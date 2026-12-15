#!/usr/bin/env node
/**
 * Real-browser smoke check for Minesweeper, driven through Orca's embedded browser.
 *
 * Usage (no extra npm dependencies):
 *   npm run dev -- --port 5174 --host 127.0.0.1     # in another terminal
 *   node scripts/browser-smoke.mjs                  # ~45 s smoke run
 *   node scripts/browser-smoke.mjs --keep-tab       # leave the browser tab open
 *   node scripts/browser-smoke.mjs --bench-runs 30  # giant-board render benchmark runs
 *
 * Requirements:
 *   - Orca is running and ORCA_CLI_COMMAND (or `orca-ide`) is on PATH.
 *   - The Vite dev server is running (the script uses the DEV-only
 *     `window.__minesweeper` handle that is stripped from production builds).
 *   - Screenshots are copied into /tmp/minesweeper-smoke-<timestamp>/.
 *
 * It exercises: 16×16/40 default, canvas pixel sample, reveal/flag/chord,
 * HUD counters and timer, flag-overflow negative counter, loss overlay and
 * frozen timer, overlay/toolbar/R restarts, win + localStorage stats + best
 * time + NEW record toast, preset buttons and 1-4 shortcuts, ?preset= parsing,
 * zoom/wheel/pan/click accuracy at multiple zoom levels, giant 100×100 fit
 * performance and interactions, 480×800 narrow / 1200×700 wide responsive
 * layout, and zero console errors/warnings.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'

const args = process.argv.slice(2)
function argValue(name, fallback) {
  const i = args.indexOf(name)
  if (i >= 0 && i + 1 < args.length && !args[i + 1].startsWith('--')) return args[i + 1]
  return fallback
}
const URL_ARG = argValue('--url', 'http://127.0.0.1:5174/')
const BENCH_RUNS = Math.max(5, Number(argValue('--bench-runs', '25')) || 25)
const KEEP_TAB = args.includes('--keep-tab')
const ORCA = process.env.ORCA_CLI_COMMAND || 'orca-ide'
const SHOT_DIR = `/tmp/minesweeper-smoke-${new Date().toISOString().replace(/[:.]/g, '-')}`
const STATS_KEY = 'minesweeper.stats.v1'
const WIDE = { width: 1200, height: 700, scale: 2 }
const NARROW = { width: 480, height: 800, scale: 2 }

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch {
    const end = Date.now() + ms
    while (Date.now() < end) {
      /* spin fallback */
    }
  }
}

function httpPing(url) {
  return new Promise((resolve, reject) => {
    let parsed
    try {
      parsed = new URL(url)
    } catch (err) {
      reject(err)
      return
    }
    const client = parsed.protocol === 'https:' ? https : http
    const req = client.get(parsed, { timeout: 4000 }, (res) => {
      res.resume()
      resolve(res.statusCode ?? 0)
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}

function orca(argv, timeout = 30000) {
  let out
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      out = execFileSync(ORCA, argv, {
        encoding: 'utf8',
        timeout,
        maxBuffer: 16 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      break
    } catch (err) {
      const stdout = err && err.stdout ? String(err.stdout) : ''
      const stderr = err && err.stderr ? String(err.stderr) : ''
      let parsedErr = null
      try {
        parsedErr = JSON.parse(stdout)
      } catch {
        /* not JSON */
      }
      const code = parsedErr && parsedErr.error ? parsedErr.error.code : ''
      const message =
        (parsedErr && parsedErr.error && parsedErr.error.message) ||
        stderr.trim() ||
        stdout.trim() ||
        String(err)
      // Orca's focus/IME guard and brief synthetic-input refusals mean the step was
      // not sent; wait a moment and retry the same command.
      const retryable =
        code === 'browser_focus_guard_unavailable' ||
        code === 'browser_user_composing' ||
        /input method|typing with an input|focus guard|retry in a moment/i.test(message)
      if (retryable && attempt < 11) {
        sleepSync(500)
        continue
      }
      throw new Error(`orca ${argv[0]} failed${code ? ` (${code})` : ''}: ${message.slice(0, 600)}`)
    }
  }
  let parsed
  try {
    parsed = JSON.parse(out)
  } catch {
    throw new Error(`orca ${argv[0]} returned non-JSON: ${out.slice(0, 300)}`)
  }
  if (!parsed || parsed.ok !== true) {
    const code = parsed && parsed.error ? parsed.error.code : ''
    const message = parsed && parsed.error ? parsed.error.message : JSON.stringify(parsed)
    throw new Error(`orca ${argv[0]} failed${code ? ` (${code})` : ''}: ${String(message).slice(0, 600)}`)
  }
  return parsed.result
}

let pageId = null
let originalStats = undefined
const checks = []
const consoleFindings = []

function check(name, ok, detail) {
  checks.push({ name, ok: Boolean(ok), detail })
  const suffix = detail === undefined || detail === '' ? '' : ` — ${detail}`
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${suffix}`)
}

function evalExpr(page, expr) {
  const wrapped = `JSON.stringify((${expr}))`
  const result = orca(['eval', '--page', page, '--expression', wrapped, '--json'])
  const raw = result && result.result
  if (typeof raw !== 'string') {
    throw new Error(`eval returned unexpected result: ${JSON.stringify(result).slice(0, 250)}`)
  }
  return JSON.parse(raw)
}

async function getState(page) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      if (!h) return { hook: false }
      const s = h.getState()
      s.hook = true
      return s
    })()`,
  )
}

async function getCell(page, row, col) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      return h ? h.getCell(${Number(row)}, ${Number(col)}) : null
    })()`,
  )
}

async function getDom(page) {
  return evalExpr(
    page,
    `(() => {
      const c = document.getElementById('board')
      const r = c.getBoundingClientRect()
      const wrap = document.getElementById('board-wrap').getBoundingClientRect()
      const tb = document.getElementById('toolbar').getBoundingClientRect()
      const ft = document.getElementById('hint').getBoundingClientRect()
      const de = document.documentElement
      const b = document.body
      const presets = [...document.querySelectorAll('#presets button')]
      const active = presets.find((el) => el.classList.contains('active'))
      const controls = [...document.querySelectorAll('#toolbar button')]
      return {
        title: document.title,
        dpr: window.devicePixelRatio,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        canvas: {
          w: c.width,
          h: c.height,
          clientW: c.clientWidth,
          clientH: c.clientHeight,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom },
        },
        wrap: { left: wrap.left, top: wrap.top, width: wrap.width, height: wrap.height, right: wrap.right, bottom: wrap.bottom },
        toolbar: { left: tb.left, top: tb.top, width: tb.width, height: tb.height, bottom: tb.bottom },
        footer: { left: ft.left, top: ft.top, width: ft.width, height: ft.height, bottom: ft.bottom },
        activePreset: active ? active.dataset.preset : null,
        presets: presets.map((el) => {
          const q = el.getBoundingClientRect()
          return {
            id: el.dataset.preset,
            text: el.textContent,
            active: el.classList.contains('active'),
            pressed: el.getAttribute('aria-pressed'),
            right: q.right,
            left: q.left,
            width: q.width,
            height: q.height,
          }
        }),
        overflow: {
          docScrollW: de.scrollWidth,
          docClientW: de.clientWidth,
          docScrollH: de.scrollHeight,
          docClientH: de.clientHeight,
          bodyScrollW: b.scrollWidth,
          bodyScrollH: b.scrollHeight,
          innerW: window.innerWidth,
          innerH: window.innerHeight,
        },
        controlsInViewport: controls.every((el) => {
          const q = el.getBoundingClientRect()
          return q.left >= -0.5 && q.right <= window.innerWidth + 0.5 && q.width > 0 && q.height > 0
        }),
        zoomText: document.getElementById('zoom-label').textContent,
        overlayHidden: document.getElementById('overlay').hidden,
        overlayTitle: document.getElementById('overlay-title').textContent,
        overlayDetail: document.getElementById('overlay-detail').textContent,
        bestText: document.getElementById('best-time').textContent,
        toastHidden: document.getElementById('toast').hidden,
        toastText: document.getElementById('toast').textContent,
      }
    })()`,
  )
}

async function countVisuals(page) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const s = h.getState()
      let hidden = 0, flagged = 0, revealed = 0
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < s.cols; c++) {
          const v = h.getCell(r, c).visual
          if (v === 'hidden') hidden++
          else if (v === 'flagged') flagged++
          else revealed++
        }
      }
      return { hidden, flagged, revealed }
    })()`,
  )
}

async function sampleCanvas(page) {
  return evalExpr(
    page,
    `(() => {
      const c = document.getElementById('board')
      const ctx = c.getContext('2d')
      const w = c.width
      const h = c.height
      const img = ctx.getImageData(0, 0, w, h).data
      const step = Math.max(1, Math.floor(Math.min(w, h) / 140))
      const classic = [
        [29, 78, 216], [21, 128, 61], [220, 38, 38], [30, 58, 138],
        [153, 27, 27], [14, 116, 144], [17, 24, 39], [107, 114, 128],
      ]
      let count = 0
      let nonBg = 0
      let light = 0
      let classicHits = 0
      let checksum = 0
      const colors = new Set()
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const i = (y * w + x) * 4
          const r = img[i]
          const g = img[i + 1]
          const b = img[i + 2]
          count++
          if (colors.size < 4000) colors.add((r << 16) | (g << 8) | b)
          checksum = (checksum + r * 3 + g * 5 + b * 7 + ((x * 31 + y * 17) & 255)) % 2147483647
          if (!(r === 11 && g === 18 && b === 32)) nonBg++
          if (r > 170 && g > 180 && b > 190) light++
          for (const [cr, cg, cb] of classic) {
            if (r === cr && g === cg && b === cb) {
              classicHits++
              break
            }
          }
        }
      }
      return { w, h, step, count, nonBg, light, colors: colors.size, checksum, classicHits }
    })()`,
  )
}

async function cellPoint(page, row, col) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const r = document.getElementById('board').getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const cs = h.getRenderer().cellSize
      const x = r.left + ((${Number(col)} + 0.5) * cs - vp.x) * vp.zoom
      const y = r.top + ((${Number(row)} + 0.5) * cs - vp.y) * vp.zoom
      return {
        x, y,
        inside: x >= r.left && x <= r.right && y >= r.top && y <= r.bottom,
        rect: { left: r.left, top: r.top, width: r.width, height: r.height },
      }
    })()`,
  )
}

const CELL_CONDITIONS = {
  hidden: `cell.visual === 'hidden'`,
  hiddenNonMine: `cell.visual === 'hidden' && !cell.mine`,
  hiddenMine: `cell.visual === 'hidden' && cell.mine`,
  flagged: `cell.visual === 'flagged'`,
}

async function findVisibleCell(page, kind, exclude = []) {
  const cond = CELL_CONDITIONS[kind]
  if (!cond) throw new Error(`unknown cell kind ${kind}`)
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const s = h.getState()
      const r = document.getElementById('board').getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const cs = h.getRenderer().cellSize
      const exclude = new Set(${JSON.stringify(exclude)})
      for (let row = 0; row < s.rows; row++) {
        for (let col = 0; col < s.cols; col++) {
          if (exclude.has(row + ',' + col)) continue
          const cell = h.getCell(row, col)
          if (!(${cond})) continue
          const x = r.left + ((col + 0.5) * cs - vp.x) * vp.zoom
          const y = r.top + ((row + 0.5) * cs - vp.y) * vp.zoom
          if (x < r.left + 6 || x > r.right - 6 || y < r.top + 6 || y > r.bottom - 6) continue
          return { row, col, x, y, cell, viewport: { ...vp } }
        }
      }
      return null
    })()`,
  )
}

async function boardScreenInfo(page) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const s = h.getState()
      const r = document.getElementById('board').getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const cs = h.getRenderer().cellSize
      const left = r.left + (0 - vp.x) * vp.zoom
      const top = r.top + (0 - vp.y) * vp.zoom
      const width = s.cols * cs * vp.zoom
      const height = s.rows * cs * vp.zoom
      return {
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        zoom: vp.zoom,
        label: document.getElementById('zoom-label').textContent,
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
      }
    })()`,
  )
}

async function clickPoint(page, x, y, button = 'left') {
  orca([
    'mouse',
    'click',
    '--page',
    page,
    '--x',
    String(Math.round(x)),
    '--y',
    String(Math.round(y)),
    '--button',
    button,
    '--json',
  ])
  await sleep(70)
}

async function clickSelector(page, selector) {
  orca(['click', '--page', page, '--selector', selector, '--json'])
  await sleep(110)
}

async function moveMouse(page, x, y) {
  orca([
    'mouse',
    'move',
    '--page',
    page,
    '--x',
    String(Math.round(x)),
    '--y',
    String(Math.round(y)),
    '--json',
  ])
  await sleep(40)
}

async function dragMouse(page, x1, y1, x2, y2, steps = 5) {
  await moveMouse(page, x1, y1)
  orca(['mouse', 'down', '--page', page, '--button', 'left', '--json'])
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    await moveMouse(page, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
  }
  orca(['mouse', 'up', '--page', page, '--button', 'left', '--json'])
  await sleep(90)
}

async function bothButtonsClick(page, x, y) {
  await moveMouse(page, x, y)
  orca(['mouse', 'down', '--page', page, '--button', 'left', '--json'])
  orca(['mouse', 'down', '--page', page, '--button', 'right', '--json'])
  orca(['mouse', 'up', '--page', page, '--button', 'left', '--json'])
  orca(['mouse', 'up', '--page', page, '--button', 'right', '--json'])
  await sleep(110)
}

async function wheelAt(page, x, y, dy) {
  await moveMouse(page, x, y)
  orca(['mouse', 'wheel', '--page', page, '--dy', String(dy), '--json'])
  await sleep(100)
}

async function realKey(page, key) {
  orca(['keypress', '--page', page, '--key', key, '--json'])
  await sleep(130)
}

async function keyEvent(page, type, key, code, keyCode) {
  return evalExpr(
    page,
    `(() => {
      window.dispatchEvent(new KeyboardEvent(${JSON.stringify(type)}, {
        key: ${JSON.stringify(key)},
        code: ${JSON.stringify(code)},
        keyCode: ${keyCode},
        which: ${keyCode},
        bubbles: true,
        cancelable: true
      }))
      return true
    })()`,
  )
}

async function tapSyntheticKey(page, key, code, keyCode) {
  await keyEvent(page, 'keydown', key, code, keyCode)
  await sleep(50)
  await keyEvent(page, 'keyup', key, code, keyCode)
  await sleep(100)
}

async function waitForHook(page, timeoutMs = 15000) {
  const start = Date.now()
  let lastErr = null
  while (Date.now() - start < timeoutMs) {
    try {
      const ok = evalExpr(
        page,
        `(() => {
          const h = window.__minesweeper
          return !!(h && document.getElementById('board'))
        })()`,
      )
      if (ok) return
    } catch (err) {
      lastErr = err
    }
    await sleep(150)
  }
  throw new Error(`timed out waiting for DEV hook: ${lastErr ? lastErr.message : 'unknown'}`)
}

async function setViewport(page, width, height, scale, settleMs = 450) {
  orca([
    'viewport',
    '--page',
    page,
    '--width',
    String(width),
    '--height',
    String(height),
    '--scale',
    String(scale),
    '--json',
  ])
  await sleep(settleMs)
}

async function screenshot(page, name) {
  const result = orca(['screenshot', '--page', page, '--json'])
  const src = result && result.path
  if (!src) return null
  const dest = path.join(SHOT_DIR, `${name}.png`)
  try {
    fs.copyFileSync(src, dest)
    return dest
  } catch {
    return src
  }
}

function consoleProblems(page) {
  const result = orca(['console', '--page', page, '--limit', '500', '--json'])
  const entries = (result && result.entries) || []
  return entries.filter((e) => /^(error|warning|warn)$/i.test(String(e.level || '')))
}

async function collectConsole(page, label) {
  try {
    const bad = consoleProblems(page)
    for (const e of bad) {
      consoleFindings.push({
        label,
        level: String(e.level),
        text: String(e.text || '').slice(0, 240),
      })
    }
  } catch {
    /* console read can fail while navigating */
  }
}

async function setupChord(page) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const s = h.getState()
      const canvas = document.getElementById('board')
      const r = canvas.getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const cs = h.getRenderer().cellSize
      const point = (row, col) => ({
        x: r.left + ((col + 0.5) * cs - vp.x) * vp.zoom,
        y: r.top + ((row + 0.5) * cs - vp.y) * vp.zoom,
      })
      const synthRightClick = (row, col) => {
        const p = point(row, col)
        canvas.dispatchEvent(new MouseEvent('mousedown', {
          button: 2, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true,
        }))
        window.dispatchEvent(new MouseEvent('mouseup', {
          button: 2, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true,
        }))
      }
      for (let row = 0; row < s.rows; row++) {
        for (let col = 0; col < s.cols; col++) {
          const cell = h.getCell(row, col)
          if (cell.visual !== 'revealed' || cell.adjacent <= 0) continue
          let hiddenNonMine = 0
          let hiddenMines = []
          let flaggedNeighbors = 0
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue
              const nr = row + dr
              const nc = col + dc
              if (nr < 0 || nr >= s.rows || nc < 0 || nc >= s.cols) continue
              const n = h.getCell(nr, nc)
              if (n.visual === 'flagged') flaggedNeighbors++
              else if (n.visual === 'hidden') {
                if (n.mine) hiddenMines.push([nr, nc])
                else hiddenNonMine++
              }
            }
          }
          if (hiddenNonMine === 0) continue
          if (flaggedNeighbors + hiddenMines.length !== cell.adjacent) continue
          const p = point(row, col)
          if (p.x < r.left + 4 || p.x > r.right - 4 || p.y < r.top + 4 || p.y > r.bottom - 4) continue
          for (const [mr, mc] of hiddenMines) synthRightClick(mr, mc)
          const after = h.getState()
          return {
            row,
            col,
            x: p.x,
            y: p.y,
            adjacent: cell.adjacent,
            newlyFlagged: hiddenMines.length,
            hiddenNonMine,
            flagCount: after.flagCount,
          }
        }
      }
      return null
    })()`,
  )
}

async function wheelAnchorInfo(page, clientX, clientY) {
  return evalExpr(
    page,
    `(() => {
      const h = window.__minesweeper
      const r = document.getElementById('board').getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const sx = ${Number(clientX)} - r.left
      const sy = ${Number(clientY)} - r.top
      const cell = h.getRenderer().screenToCell(sx, sy)
      return {
        vp,
        cell,
        boardPoint: { x: vp.x + sx / vp.zoom, y: vp.y + sy / vp.zoom },
        label: document.getElementById('zoom-label').textContent,
      }
    })()`,
  )
}

async function assertBoardFits(page, label, tolerance = 1.5) {
  const info = await boardScreenInfo(page)
  const fits =
    info.left >= info.rect.left - tolerance &&
    info.top >= info.rect.top - tolerance &&
    info.right <= info.rect.right + tolerance &&
    info.bottom <= info.rect.bottom + tolerance
  const labelOk = info.label === `${Math.round(info.zoom * 100)}%`
  check(`${label} board fits inside canvas with synced zoom label`, fits && labelOk, `zoom=${info.zoom.toFixed(4)} label=${info.label} board=[${info.left.toFixed(1)},${info.top.toFixed(1)},${info.right.toFixed(1)},${info.bottom.toFixed(1)}] canvas=[${info.rect.left.toFixed(1)},${info.rect.top.toFixed(1)},${info.rect.right.toFixed(1)},${info.rect.bottom.toFixed(1)}]`)
  return info
}

async function main() {
  console.log(`Minesweeper browser smoke check via ${ORCA}`)
  console.log(`URL: ${URL_ARG}`)
  fs.mkdirSync(SHOT_DIR, { recursive: true })

  // 1. Dev server reachable.
  try {
    const status = await httpPing(URL_ARG)
    check('dev server responds', status >= 200 && status < 500, `HTTP ${status}`)
  } catch (err) {
    check('dev server responds', false, String(err.message || err))
    throw new Error('dev server is not reachable — start it with `npm run dev -- --port 5174 --host 127.0.0.1`')
  }

  // 2. Open a tab owned by this run, clear/preserve profile stats, reload cleanly.
  const tab = orca(['tab', 'create', '--url', URL_ARG, '--json'])
  pageId = tab.browserPageId
  console.log(`browser tab: ${pageId}`)
  await waitForHook(pageId)
  originalStats = evalExpr(pageId, `localStorage.getItem(${JSON.stringify(STATS_KEY)})`)
  evalExpr(pageId, `(() => { localStorage.removeItem(${JSON.stringify(STATS_KEY)}); return true })()`)
  orca(['reload', '--page', pageId, '--json'])
  await waitForHook(pageId)
  await setViewport(pageId, WIDE.width, WIDE.height, WIDE.scale)

  // ---------------------------------------------------------------------------
  // Boot / default 16×16 (40 mines)
  // ---------------------------------------------------------------------------
  let st = await getState(pageId)
  let dom = await getDom(pageId)
  const visuals0 = await countVisuals(pageId)
  const px0 = await sampleCanvas(pageId)
  check('DEV handle present', st.hook === true)
  check('document title', dom.title === 'Minesweeper · 扫雷', dom.title)
  check('default loads 16×16 / 40 mines on the medium preset', st.rows === 16 && st.cols === 16 && st.mines === 40 && st.presetId === 'medium', `${st.rows}×${st.cols} / ${st.mines}, preset=${st.presetId}`)
  check('HUD starts at MINES 040 / TIME 000 / best —', st.mineCounter === '040' && st.timerText === '000' && st.bestTime === '—' && dom.zoomText === st.zoomLabel, `mines=${st.mineCounter} timer=${st.timerText} best=${st.bestTime} zoom=${dom.zoomText}`)
  check('medium preset button active and 4 presets present', dom.activePreset === 'medium' && dom.presets.length === 4 && dom.presets.every((p) => p.pressed === (p.id === 'medium' ? 'true' : 'false')), `${dom.presets.map((p) => `${p.id}${p.active ? '*' : ''}`).join(',')}`)
  check('all 256 cells hidden in ready state', st.status === 'ready' && st.minesPlaced === false && st.revealedCount === 0 && st.flagCount === 0 && visuals0.hidden === 256 && visuals0.flagged === 0 && visuals0.revealed === 0, JSON.stringify(visuals0))
  check('canvas backing store matches CSS size × DPR (DPR 2)', dom.dpr === 2 && dom.canvas.w === Math.round(dom.canvas.clientW * dom.dpr) && dom.canvas.h === Math.round(dom.canvas.clientH * dom.dpr) && Math.abs(dom.canvas.rect.width - dom.canvas.clientW) <= 1 && Math.abs(dom.canvas.rect.height - dom.canvas.clientH) <= 1, `dpr=${dom.dpr} backing=${dom.canvas.w}×${dom.canvas.h} client=${dom.canvas.clientW}×${dom.canvas.clientH} rect=${dom.canvas.rect.width.toFixed(2)}×${dom.canvas.rect.height.toFixed(2)}`)
  check('canvas fills board-wrap', Math.abs(dom.canvas.rect.width - dom.wrap.width) <= 1.5 && Math.abs(dom.canvas.rect.height - dom.wrap.height) <= 1.5, `canvas=${dom.canvas.rect.width.toFixed(1)}×${dom.canvas.rect.height.toFixed(1)} wrap=${dom.wrap.width.toFixed(1)}×${dom.wrap.height.toFixed(1)}`)
  const noOverflow0 = dom.overflow.docScrollW <= dom.overflow.docClientW + 1 && dom.overflow.docScrollH <= dom.overflow.docClientH + 1 && dom.overflow.bodyScrollW <= dom.overflow.innerW + 1 && dom.overflow.bodyScrollH <= dom.overflow.innerH + 1
  check('wide layout has no overflow/scrollbars and controls stay visible', noOverflow0 && dom.controlsInViewport, JSON.stringify(dom.overflow))
  check('default canvas renders non-blank board', px0.nonBg > px0.count * 0.05 && px0.light > px0.count * 0.02 && px0.colors >= 4, `samples=${px0.count} nonBg=${px0.nonBg} light=${px0.light} colors=${px0.colors}`)
  const infoFull = await assertBoardFits(pageId, 'default medium')
  check('default medium zoom is 100% (fit never zooms above 1)', infoFull.zoom === 1 && infoFull.label === '100%', `zoom=${infoFull.zoom}`)
  let shot = await screenshot(pageId, '01-default')
  check('default screenshot captured', Boolean(shot), shot || '')
  await collectConsole(pageId, 'boot')

  // ---------------------------------------------------------------------------
  // Reveal / timer / flag / chord
  // ---------------------------------------------------------------------------
  const p88 = await cellPoint(pageId, 8, 8)
  check('cell (8,8) center point is inside the canvas', p88.inside, `(${p88.x.toFixed(1)}, ${p88.y.toFixed(1)})`)
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(120)
  st = await getState(pageId)
  const c88 = await getCell(pageId, 8, 8)
  check('left click reveals the clicked cell and starts play', st.status === 'playing' && st.minesPlaced === true && c88.visual === 'revealed' && c88.mine === false, `status=${st.status} cell=${c88.visual} mine=${c88.mine}`)
  check('first click is safe and zero flood opens a region', c88.adjacent === 0 && st.revealedCount >= 9, `adjacent=${c88.adjacent} revealed=${st.revealedCount}`)
  check('timer starts running on first reveal', st.timerRunning === true, `timer=${st.timerText}`)
  const px1 = await sampleCanvas(pageId)
  check('canvas re-renders after reveal with colored numbers', px1.checksum !== px0.checksum && px1.nonBg > 0 && px1.classicHits > 0, `checksum ${px0.checksum}->${px1.checksum} classicHits=${px1.classicHits} colors=${px1.colors}`)
  await sleep(1200)
  st = await getState(pageId)
  check('timer advances on the HUD after ~1.2s', st.timerElapsed >= 1 && st.timerText !== '000' && /^\d{3}$/.test(st.timerText), `elapsed=${st.timerElapsed} text=${st.timerText}`)
  check('mine counter stays 040 after revealing', st.mineCounter === '040', st.mineCounter)
  shot = await screenshot(pageId, '02-revealed')
  check('revealed screenshot captured', Boolean(shot), shot || '')

  const flagTarget = await findVisibleCell(pageId, 'hidden')
  check('found a hidden cell for flagging', flagTarget !== null)
  const beforeFlag = await getState(pageId)
  await clickPoint(pageId, flagTarget.x, flagTarget.y, 'right')
  let cellNow = await getCell(pageId, flagTarget.row, flagTarget.col)
  st = await getState(pageId)
  check('right click flags the hidden cell and decrements MINES', st.flagCount === beforeFlag.flagCount + 1 && st.remainingMines === beforeFlag.remainingMines - 1 && st.mineCounter === '039' && cellNow.visual === 'flagged' && cellNow.flagged === true, `flagCount=${st.flagCount} counter=${st.mineCounter} visual=${cellNow.visual}`)
  await clickPoint(pageId, flagTarget.x, flagTarget.y, 'right')
  cellNow = await getCell(pageId, flagTarget.row, flagTarget.col)
  st = await getState(pageId)
  check('right click again unflags and restores MINES 040', st.flagCount === beforeFlag.flagCount && st.mineCounter === '040' && cellNow.visual === 'hidden' && cellNow.flagged === false, `flagCount=${st.flagCount} counter=${st.mineCounter}`)

  // Middle-click chord.
  const chord1 = await setupChord(pageId)
  check('chord setup found a revealed numbered cell with hidden neighbors', chord1 !== null, chord1 ? `cell=(${chord1.row},${chord1.col}) newlyFlagged=${chord1.newlyFlagged} hiddenNonMine=${chord1.hiddenNonMine}` : 'none')
  if (chord1) {
    let before = await getState(pageId)
    await clickPoint(pageId, chord1.x, chord1.y, 'middle')
    await sleep(110)
    const after = await getState(pageId)
    check('middle click chords when nearby flags match the number', after.status === 'playing' && after.revealedCount > before.revealedCount && after.version === before.version + 1 && after.flagCount === before.flagCount, `revealed ${before.revealedCount}->${after.revealedCount} version ${before.version}->${after.version} flags ${before.flagCount}->${after.flagCount}`)
  }

  // Both-buttons chord (left down then right down) must fire exactly once, not toggle a flag.
  const chord2 = await setupChord(pageId)
  check('second chord setup found another frontier cell', chord2 !== null, chord2 ? `cell=(${chord2.row},${chord2.col})` : 'none')
  if (chord2) {
    let before = await getState(pageId)
    await bothButtonsClick(pageId, chord2.x, chord2.y)
    await sleep(110)
    const after = await getState(pageId)
    check('left+right chord fires once without double-toggle', after.status === 'playing' && after.revealedCount > before.revealedCount && after.version === before.version + 1 && after.flagCount === before.flagCount, `revealed ${before.revealedCount}->${after.revealedCount} version ${before.version}->${before.version + 1} flags ${before.flagCount}->${after.flagCount} (actual ${after.version}/${after.flagCount})`)
  }
  shot = await screenshot(pageId, '03-chord')
  check('chord screenshot captured', Boolean(shot), shot || '')

  // ---------------------------------------------------------------------------
  // Flag overflow → negative counter, then clean restart via toolbar
  // ---------------------------------------------------------------------------
  await clickSelector(pageId, '#restart-btn')
  st = await getState(pageId)
  check('toolbar restart starts a clean ready game', st.status === 'ready' && st.revealedCount === 0 && st.flagCount === 0 && st.timerText === '000' && st.timerElapsed === 0 && st.overlayHidden === true && st.version === 0, `status=${st.status} timer=${st.timerText} version=${st.version}`)

  const overflow = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const s = h.getState()
      const canvas = document.getElementById('board')
      const r = canvas.getBoundingClientRect()
      const vp = h.getRenderer().getViewport()
      const cs = h.getRenderer().cellSize
      let flagged = 0
      for (let row = 0; row < s.rows && flagged < 41; row++) {
        for (let col = 0; col < s.cols && flagged < 41; col++) {
          if (h.getCell(row, col).visual !== 'hidden') continue
          const x = r.left + ((col + 0.5) * cs - vp.x) * vp.zoom
          const y = r.top + ((row + 0.5) * cs - vp.y) * vp.zoom
          canvas.dispatchEvent(new MouseEvent('mousedown', {
            button: 2, clientX: x, clientY: y, bubbles: true, cancelable: true,
          }))
          window.dispatchEvent(new MouseEvent('mouseup', {
            button: 2, clientX: x, clientY: y, bubbles: true, cancelable: true,
          }))
          flagged++
        }
      }
      return { flagged, state: h.getState() }
    })()`,
  )
  st = overflow.state
  check('flagging more cells than mines shows negative HUD counter "-01"', st.flagCount === 41 && st.remainingMines === -1 && st.mineCounter === '-01', `flagged=${st.flagCount} remaining=${st.remainingMines} counter=${st.mineCounter}`)
  check('flag overflow shows the hint toast', st.toastHidden === false && st.toastText.includes('旗子'), `toast="${st.toastText}" hidden=${st.toastHidden}`)
  shot = await screenshot(pageId, '04-flag-overflow')
  check('flag-overflow screenshot captured', Boolean(shot), shot || '')
  await clickSelector(pageId, '#restart-btn')
  st = await getState(pageId)
  check('restart clears flag overflow, toast and HUD', st.flagCount === 0 && st.mineCounter === '040' && st.toastHidden === true && st.overlayHidden === true, `flags=${st.flagCount} counter=${st.mineCounter} toastHidden=${st.toastHidden}`)

  // ---------------------------------------------------------------------------
  // Loss: wrong flag, mine click, overlay, frozen timer, mine visibility, restarts
  // ---------------------------------------------------------------------------
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(120)
  await sleep(1100) // ensure the frozen timer shows a non-zero value
  const wrongFlag = await findVisibleCell(pageId, 'hiddenNonMine')
  const mineCell = await findVisibleCell(pageId, 'hiddenMine')
  check('found a hidden non-mine (wrong flag) and a hidden mine before loss', wrongFlag !== null && mineCell !== null)
  if (wrongFlag && mineCell) {
    await clickPoint(pageId, wrongFlag.x, wrongFlag.y, 'right')
    await sleep(80)
    const preLoss = await getState(pageId)
    const wrongCheck = await getCell(pageId, wrongFlag.row, wrongFlag.col)
    check('wrong flag is placed on a non-mine cell', wrongCheck.visual === 'flagged' && wrongCheck.mine === false && preLoss.flagCount === 1 && preLoss.mineCounter === '039', `flag=${wrongCheck.visual} mine=${wrongCheck.mine} counter=${preLoss.mineCounter}`)
    const pxPreLoss = await sampleCanvas(pageId)
    await clickPoint(pageId, mineCell.x, mineCell.y, 'left')
    await sleep(140)
    const lost = await getState(pageId)
    const mineAfter = await getCell(pageId, mineCell.row, mineCell.col)
    const pxLost = await sampleCanvas(pageId)
    check('clicking a mine loses and shows the lose overlay', lost.status === 'lost' && lost.overlayHidden === false && lost.overlayTitle.includes('踩雷'), `status=${lost.status} title="${lost.overlayTitle}"`)
    check('lose overlay detail shows progress and time', lost.overlayDetail.includes('已翻开') && lost.overlayDetail.includes('用时'), lost.overlayDetail)
    check('clicked mine is revealed and rendered as exploded', mineAfter.visual === 'revealed' && mineAfter.mine === true && pxLost.checksum !== pxPreLoss.checksum, `visual=${mineAfter.visual} mine=${mineAfter.mine}`)
    check('wrong flag remains flagged and counter shows 039', lost.flagCount === 1 && lost.mineCounter === '039', `flags=${lost.flagCount} counter=${lost.mineCounter}`)
    check('timer freezes on loss', lost.timerRunning === false && lost.timerElapsed >= 1, `running=${lost.timerRunning} elapsed=${lost.timerElapsed} text=${lost.timerText}`)
    const frozenElapsed = lost.timerElapsed
    const frozenText = lost.timerText
    await sleep(1200)
    const stillLost = await getState(pageId)
    check('timer text stays frozen after loss', stillLost.timerElapsed === frozenElapsed && stillLost.timerText === frozenText, `${frozenText} -> ${stillLost.timerText}`)
    shot = await screenshot(pageId, '05-lost')
    check('lost screenshot captured', Boolean(shot), shot || '')
    await clickSelector(pageId, '#overlay-restart')
    st = await getState(pageId)
    check('overlay restart starts a fresh game and hides overlay', st.status === 'ready' && st.revealedCount === 0 && st.flagCount === 0 && st.timerText === '000' && st.overlayHidden === true && st.overlayTitle === '' && st.overlayDetail === '', `status=${st.status} overlayHidden=${st.overlayHidden}`)
  }

  // Toolbar restart and R key restart, plus check no duplicated input handlers.
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(100)
  st = await getState(pageId)
  check('new game after overlay restart takes a click reveal', st.status === 'playing' && st.revealedCount >= 9)
  await clickSelector(pageId, '#restart-btn')
  st = await getState(pageId)
  check('toolbar restart mid-game resets to ready', st.status === 'ready' && st.revealedCount === 0 && st.timerText === '000' && st.timerRunning === false, `status=${st.status} timer=${st.timerText}`)
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(100)
  await realKey(pageId, 'r')
  st = await getState(pageId)
  check('R key restarts to a clean ready game', st.status === 'ready' && st.revealedCount === 0 && st.flagCount === 0 && st.timerText === '000' && st.overlayHidden === true && st.version === 0, `status=${st.status} version=${st.version}`)
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(110)
  st = await getState(pageId)
  check('single click after repeated restarts applies one mutation (no listener leak)', st.status === 'playing' && st.version === 1 && st.revealedCount >= 9, `version=${st.version} revealed=${st.revealedCount}`)

  // ---------------------------------------------------------------------------
  // Win: stats localStorage, best time, consistent seconds, NEW record
  // ---------------------------------------------------------------------------
  evalExpr(pageId, `(() => { localStorage.removeItem(${JSON.stringify(STATS_KEY)}); return true })()`)
  await clickSelector(pageId, '#restart-btn')
  st = await getState(pageId)
  check('clearing stats resets best label to —', st.bestTime === '—', st.bestTime)
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(100)
  const winRes = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const ok = h.debugWin()
      const s = h.getState()
      s.debugWinOk = ok
      return s
    })()`,
  )
  const winSeconds = Number(winRes.timerText)
  check('debugWin ends the game on the win overlay', winRes.debugWinOk === true && winRes.status === 'won' && winRes.overlayHidden === false && winRes.overlayTitle.includes('通关'), `status=${winRes.status} title="${winRes.overlayTitle}"`)
  check('win auto-flags all mines and HUD shows 000', winRes.flagCount === 40 && winRes.remainingMines === 0 && winRes.mineCounter === '000' && winRes.timerRunning === false, `flags=${winRes.flagCount} remaining=${winRes.remainingMines} counter=${winRes.mineCounter}`)
  check('win timer, overlay detail and best time use one normalized value (>=1s)', winSeconds >= 1 && winRes.timerElapsed === winSeconds && winRes.overlayDetail.includes(`用时 ${winSeconds} 秒`) && winRes.overlayDetail.includes(`最佳 ${winSeconds}s`) && winRes.bestTime === `${winSeconds}s`, `timer=${winRes.timerText} best=${winRes.bestTime} detail="${winRes.overlayDetail}"`)
  check('first win shows the NEW record toast', winRes.toastHidden === false && winRes.toastText.includes('新纪录'), `toast="${winRes.toastText}" hidden=${winRes.toastHidden}`)
  const stats1 = evalExpr(pageId, `JSON.parse(localStorage.getItem(${JSON.stringify(STATS_KEY)}) || 'null')`)
  check('win persists played/won/best in localStorage', stats1 !== null && stats1.played.medium === 1 && stats1.won.medium === 1 && stats1.best.medium === winSeconds, JSON.stringify(stats1))
  shot = await screenshot(pageId, '06-won')
  check('won screenshot captured', Boolean(shot), shot || '')
  await clickSelector(pageId, '#overlay-restart')
  st = await getState(pageId)
  check('best time label persists after win restart', st.status === 'ready' && st.overlayHidden === true && st.bestTime === `${winSeconds}s`, `best=${st.bestTime}`)

  // Improving an existing best (99s -> fast win) updates localStorage and shows NEW record.
  evalExpr(
    pageId,
    `(() => {
      localStorage.setItem(${JSON.stringify(STATS_KEY)}, JSON.stringify({ best: { medium: 99 }, won: { medium: 1 }, played: { medium: 1 } }))
      return true
    })()`,
  )
  await clickSelector(pageId, '#restart-btn')
  st = await getState(pageId)
  check('best label reloads injected 99s record', st.bestTime === '99s', st.bestTime)
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(100)
  const win2 = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const ok = h.debugWin()
      const s = h.getState()
      s.debugWinOk = ok
      return s
    })()`,
  )
  const stats2 = evalExpr(pageId, `JSON.parse(localStorage.getItem(${JSON.stringify(STATS_KEY)}) || 'null')`)
  check('winning faster than the stored best updates best and shows NEW record', win2.debugWinOk === true && stats2 !== null && stats2.best.medium < 99 && win2.bestTime === `${stats2.best.medium}s` && win2.overlayDetail.includes(`最佳 ${stats2.best.medium}s`) && win2.toastHidden === false && win2.toastText.includes('新纪录'), `best=${win2.bestTime} stats=${JSON.stringify(stats2)} toast="${win2.toastText}"`)
  await clickSelector(pageId, '#overlay-restart')

  // Slower win against an unbeatable 1s best must NOT show NEW record.
  evalExpr(
    pageId,
    `(() => {
      localStorage.setItem(${JSON.stringify(STATS_KEY)}, JSON.stringify({ best: { medium: 1 }, won: { medium: 1 }, played: { medium: 1 } }))
      return true
    })()`,
  )
  await clickSelector(pageId, '#restart-btn')
  await clickPoint(pageId, p88.x, p88.y, 'left')
  await sleep(100)
  await sleep(2100)
  const win3 = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const ok = h.debugWin()
      const s = h.getState()
      s.debugWinOk = ok
      return s
    })()`,
  )
  const stats3 = evalExpr(pageId, `JSON.parse(localStorage.getItem(${JSON.stringify(STATS_KEY)}) || 'null')`)
  check('slower win keeps best time and does not show NEW record', win3.debugWinOk === true && win3.timerElapsed >= 2 && stats3 !== null && stats3.best.medium === 1 && win3.bestTime === '1s' && win3.toastHidden === true, `elapsed=${win3.timerElapsed} best=${win3.bestTime} stats=${JSON.stringify(stats3)} toastHidden=${win3.toastHidden}`)
  await clickSelector(pageId, '#overlay-restart')

  // debugLose hook sanity check.
  const loseRes = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const ok = h.debugLose()
      const s = h.getState()
      s.debugLoseOk = ok
      return s
    })()`,
  )
  check('debugLose ends the game with the lose overlay', loseRes.debugLoseOk === true && loseRes.status === 'lost' && loseRes.overlayHidden === false && loseRes.overlayTitle.includes('踩雷'), `ok=${loseRes.debugLoseOk} status=${loseRes.status}`)
  await clickSelector(pageId, '#overlay-restart')
  await collectConsole(pageId, 'gameplay')

  // ---------------------------------------------------------------------------
  // Preset switching (buttons + keyboard 1-4) and ?preset= parsing
  // ---------------------------------------------------------------------------
  const presetExpectations = [
    { id: 'easy', rows: 9, cols: 9, mines: 10, hud: '010' },
    { id: 'expert', rows: 16, cols: 30, mines: 99, hud: '099' },
    { id: 'medium', rows: 16, cols: 16, mines: 40, hud: '040' },
    { id: 'giant', rows: 100, cols: 100, mines: 2000, hud: '2000' },
  ]
  for (const p of presetExpectations) {
    await clickSelector(pageId, `#presets button[data-preset="${p.id}"]`)
    await sleep(160)
    const ps = await getState(pageId)
    const pd = await getDom(pageId)
    check(`preset button ${p.id} starts ${p.rows}×${p.cols}/${p.mines} and fits`, ps.rows === p.rows && ps.cols === p.cols && ps.mines === p.mines && ps.presetId === p.id && ps.mineCounter === p.hud && pd.activePreset === p.id && ps.status === 'ready', `${ps.rows}×${ps.cols} ${ps.mineCounter} active=${pd.activePreset}`)
    await assertBoardFits(pageId, `preset ${p.id}`)
  }

  // Keyboard 1-4 shortcuts.
  const keyPresetChecks = [
    ['1', 'easy', 9, 9, 10],
    ['2', 'medium', 16, 16, 40],
    ['3', 'expert', 16, 30, 99],
    ['4', 'giant', 100, 100, 2000],
    ['2', 'medium', 16, 16, 40],
  ]
  for (const [key, id, rows, cols, mines] of keyPresetChecks) {
    await realKey(pageId, key)
    const ks = await getState(pageId)
    const kd = await getDom(pageId)
    check(`keyboard ${key} selects ${id} (${rows}×${cols}/${mines})`, ks.presetId === id && ks.rows === rows && ks.cols === cols && ks.mines === mines && kd.activePreset === id, `preset=${ks.presetId} active=${kd.activePreset}`)
  }

  // ?preset= URL handling (giant and invalid fallback).
  function urlWithPreset(id) {
    const u = new URL(URL_ARG)
    u.search = `?preset=${encodeURIComponent(id)}`
    return u.toString()
  }
  orca(['goto', '--page', pageId, '--url', urlWithPreset('giant'), '--json'])
  await waitForHook(pageId)
  await setViewport(pageId, WIDE.width, WIDE.height, WIDE.scale)
  st = await getState(pageId)
  dom = await getDom(pageId)
  check('?preset=giant boots the giant board directly', st.presetId === 'giant' && st.rows === 100 && st.cols === 100 && st.mines === 2000 && dom.activePreset === 'giant', `preset=${st.presetId} ${st.rows}×${st.cols}`)
  orca(['goto', '--page', pageId, '--url', urlWithPreset('bogus'), '--json'])
  await waitForHook(pageId)
  await setViewport(pageId, WIDE.width, WIDE.height, WIDE.scale)
  st = await getState(pageId)
  check('?preset=bogus falls back to the default medium preset', st.presetId === 'medium' && st.rows === 16 && st.cols === 16 && st.mines === 40, `preset=${st.presetId}`)
  await collectConsole(pageId, 'preset-query')

  // ---------------------------------------------------------------------------
  // Giant 100×100 smoke + render benchmark + zoom/pan/click accuracy
  // ---------------------------------------------------------------------------
  await clickSelector(pageId, '#presets button[data-preset="giant"]')
  await sleep(220)
  st = await getState(pageId)
  dom = await getDom(pageId)
  const visualsGiant = await countVisuals(pageId)
  const pxGiant = await sampleCanvas(pageId)
  check('giant preset is 100×100 / 2000 with 10,000 hidden cells and HUD 2000', st.rows === 100 && st.cols === 100 && st.mines === 2000 && st.mineCounter === '2000' && dom.activePreset === 'giant' && st.status === 'ready' && visualsGiant.hidden === 10000, JSON.stringify(visualsGiant))
  check('giant fit canvas renders non-blank', pxGiant.nonBg > pxGiant.count * 0.05 && pxGiant.light > pxGiant.count * 0.02 && pxGiant.colors >= 3, `samples=${pxGiant.count} nonBg=${pxGiant.nonBg} light=${pxGiant.light} colors=${pxGiant.colors}`)
  const giantFitInfo = await assertBoardFits(pageId, 'giant fit')
  check('giant fit zoom is below 100% and label synced', giantFitInfo.zoom < 1 && giantFitInfo.label === `${Math.round(giantFitInfo.zoom * 100)}%`, `zoom=${giantFitInfo.zoom.toFixed(4)} label=${giantFitInfo.label}`)
  const bench = evalExpr(
    pageId,
    `(() => {
      const h = window.__minesweeper
      const r = h.getRenderer()
      for (let i = 0; i < 3; i++) r.render()
      const times = []
      for (let i = 0; i < ${BENCH_RUNS}; i++) {
        const t = performance.now()
        r.render()
        times.push(performance.now() - t)
      }
      const sorted = [...times].sort((a, b) => a - b)
      return {
        runs: ${BENCH_RUNS},
        min: sorted[0],
        median: sorted[Math.floor(sorted.length / 2)],
        p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))],
        max: sorted[sorted.length - 1],
        avg: times.reduce((a, b) => a + b, 0) / times.length,
        cellPx: r.cellSize * r.getViewport().zoom,
        backing: document.getElementById('board').width + 'x' + document.getElementById('board').height,
        dpr: window.devicePixelRatio,
      }
    })()`,
  )
  console.log(
    `  giant render benchmark (${bench.runs} runs, cellPx=${bench.cellPx.toFixed(2)}, backing=${bench.backing}, dpr=${bench.dpr}): min=${bench.min.toFixed(2)}ms median=${bench.median.toFixed(2)}ms p95=${bench.p95.toFixed(2)}ms max=${bench.max.toFixed(2)}ms avg=${bench.avg.toFixed(2)}ms`,
  )
  check('giant fit render median under 16ms target', bench.median < 16, `median=${bench.median.toFixed(2)}ms min=${bench.min.toFixed(2)}ms p95=${bench.p95.toFixed(2)}ms`)
  shot = await screenshot(pageId, '07-giant-fit')
  check('giant fit screenshot captured', Boolean(shot), shot || '')

  // Click accuracy on giant at fit zoom.
  let target = await findVisibleCell(pageId, 'hiddenNonMine')
  check('giant fit has a visible hidden non-mine cell', target !== null, target ? `(${target.row},${target.col})` : 'none')
  if (target) {
    const sc = evalExpr(
      pageId,
      `(() => {
        const h = window.__minesweeper
        const r = document.getElementById('board').getBoundingClientRect()
        return h.getRenderer().screenToCell(${target.x} - r.left, ${target.y} - r.top)
      })()`,
    )
    check('renderer screenToCell matches target at giant fit', sc.row === target.row && sc.col === target.col, `${JSON.stringify(sc)} vs (${target.row},${target.col})`)
    await clickPoint(pageId, target.x, target.y, 'left')
    await sleep(180)
    const cellAfter = await getCell(pageId, target.row, target.col)
    st = await getState(pageId)
    check('giant fit click reveals the exact cell under the cursor', cellAfter.visual === 'revealed' && st.status === 'playing' && st.revealedCount >= 1, `cell=(${target.row},${target.col}) visual=${cellAfter.visual} revealed=${st.revealedCount}`)
  }

  // Zoom in a little (5 clicks ≈ 49% zoom), pan, check click accuracy.
  for (let i = 0; i < 5; i++) {
    await clickSelector(pageId, '#zoom-in')
    await sleep(45)
  }
  await sleep(120)
  st = await getState(pageId)
  dom = await getDom(pageId)
  const giantZoom1 = st.viewport.zoom
  check('giant zoom-in buttons increase zoom and sync label', giantZoom1 > giantFitInfo.zoom * 2 && dom.zoomText === `${Math.round(giantZoom1 * 100)}%`, `zoom=${giantFitInfo.zoom.toFixed(3)}->${giantZoom1.toFixed(3)} label=${dom.zoomText}`)

  // Wheel zoom around cursor at this zoom (both axes pannable) must preserve the anchor.
  const anchorPoint = await evalExpr(
    pageId,
    `(() => {
      const r = document.getElementById('board').getBoundingClientRect()
      const h = window.__minesweeper
      const vp = h.getRenderer().getViewport()
      return { x: r.left + r.width * 0.42, y: r.top + r.height * 0.4, vp }
    })()`,
  )
  const anchorBefore = await wheelAnchorInfo(pageId, anchorPoint.x, anchorPoint.y)
  await wheelAt(pageId, anchorPoint.x, anchorPoint.y, -120)
  const anchorAfter = await wheelAnchorInfo(pageId, anchorPoint.x, anchorPoint.y)
  const anchorDx = Math.abs(anchorAfter.boardPoint.x - anchorBefore.boardPoint.x)
  const anchorDy = Math.abs(anchorAfter.boardPoint.y - anchorBefore.boardPoint.y)
  check('wheel zoom changes zoom and syncs label', anchorAfter.vp.zoom > anchorBefore.vp.zoom && anchorAfter.label === `${Math.round(anchorAfter.vp.zoom * 100)}%`, `zoom ${anchorBefore.vp.zoom.toFixed(3)}->${anchorAfter.vp.zoom.toFixed(3)} label=${anchorAfter.label}`)
  check('wheel zoom keeps the board point under the cursor fixed', anchorDx < 0.75 && anchorDy < 0.75 && anchorAfter.cell.row === anchorBefore.cell.row && anchorAfter.cell.col === anchorBefore.cell.col, `dx=${anchorDx.toFixed(3)} dy=${anchorDy.toFixed(3)} cell=${JSON.stringify(anchorAfter.cell)}`)
  await wheelAt(pageId, anchorPoint.x, anchorPoint.y, 120)
  const anchorOut = await wheelAnchorInfo(pageId, anchorPoint.x, anchorPoint.y)
  check('wheel zoom-out also preserves the cursor anchor', anchorOut.vp.zoom < anchorAfter.vp.zoom && Math.abs(anchorOut.boardPoint.x - anchorBefore.boardPoint.x) < 0.75 && Math.abs(anchorOut.boardPoint.y - anchorBefore.boardPoint.y) < 0.75, `zoom=${anchorOut.vp.zoom.toFixed(3)}`)

  // Pan drag on giant: viewport moves, no cell is revealed.
  const dragStart = await findVisibleCell(pageId, 'hidden')
  if (dragStart) {
    const beforeDrag = await getState(pageId)
    const beforeVp = beforeDrag.viewport
    await dragMouse(pageId, dragStart.x, dragStart.y, dragStart.x + 64, dragStart.y + 42)
    const afterDrag = await getState(pageId)
    const movedX = Math.abs(afterDrag.viewport.x - beforeVp.x) > 0.01
    const movedY = Math.abs(afterDrag.viewport.y - beforeVp.y) > 0.01
    check('drag pan moves the viewport without revealing/flagging cells', movedX && movedY && afterDrag.version === beforeDrag.version && afterDrag.revealedCount === beforeDrag.revealedCount && afterDrag.flagCount === beforeDrag.flagCount, `x ${beforeVp.x.toFixed(1)}->${afterDrag.viewport.x.toFixed(1)} y ${beforeVp.y.toFixed(1)}->${afterDrag.viewport.y.toFixed(1)} version=${beforeDrag.version}->${afterDrag.version}`)
    shot = await screenshot(pageId, '08-giant-zoomed')
    check('giant zoomed screenshot captured', Boolean(shot), shot || '')
    // Click accuracy after zoom + pan.
    const target2 = await findVisibleCell(pageId, 'hiddenNonMine')
    check('giant zoomed/panned view has a visible hidden non-mine cell', target2 !== null, target2 ? `(${target2.row},${target2.col})` : 'none')
    if (target2) {
      const preClick = await getState(pageId)
      await clickPoint(pageId, target2.x, target2.y, 'left')
      await sleep(160)
      const cellAfter2 = await getCell(pageId, target2.row, target2.col)
      const postClick = await getState(pageId)
      check('giant click accuracy holds after zoom and pan', cellAfter2.visual === 'revealed' && postClick.version > preClick.version && postClick.revealedCount > preClick.revealedCount, `cell=(${target2.row},${target2.col}) visual=${cellAfter2.visual}`)
    }
  }

  // Zoom out button and fit button restore the fit.
  const giantBeforeOut = (await getState(pageId)).viewport.zoom
  await clickSelector(pageId, '#zoom-out')
  st = await getState(pageId)
  check('zoom-out button decreases giant zoom', st.viewport.zoom < giantBeforeOut * 0.95 && st.zoomLabel === `${Math.round(st.viewport.zoom * 100)}%`, `zoom=${giantBeforeOut.toFixed(3)}->${st.viewport.zoom.toFixed(3)} label=${st.zoomLabel}`)
  await clickSelector(pageId, '#fit-btn')
  await sleep(100)
  const giantRefit = await assertBoardFits(pageId, 'giant refit')
  check('fit button restores giant fit zoom', Math.abs(giantRefit.zoom - giantFitInfo.zoom) < 0.0005, `fit=${giantFitInfo.zoom.toFixed(4)} refit=${giantRefit.zoom.toFixed(4)}`)
  await collectConsole(pageId, 'giant')

  // ---------------------------------------------------------------------------
  // Medium zoom / pan / click accuracy / hover / drag threshold
  // ---------------------------------------------------------------------------
  await clickSelector(pageId, '#presets button[data-preset="medium"]')
  await sleep(180)
  // Place mines with a first reveal, then test click accuracy at multiple zooms.
  const mediumPoint = await cellPoint(pageId, 8, 8)
  await clickPoint(pageId, mediumPoint.x, mediumPoint.y, 'left')
  await sleep(130)

  // Zoom buttons.
  let vpBefore = (await getState(pageId)).viewport
  await clickSelector(pageId, '#zoom-in')
  let zoomState = await getState(pageId)
  const zoomedIn = zoomState.viewport.zoom
  check('zoom-in button increases zoom and updates label', zoomedIn > vpBefore.zoom * 1.1 && zoomState.zoomLabel === `${Math.round(zoomedIn * 100)}%`, `zoom=${vpBefore.zoom.toFixed(3)}->${zoomedIn.toFixed(3)} label=${zoomState.zoomLabel}`)
  await clickSelector(pageId, '#zoom-out')
  zoomState = await getState(pageId)
  check('zoom-out button decreases zoom', zoomState.viewport.zoom < zoomedIn * 0.95 && Math.abs(zoomState.viewport.zoom - vpBefore.zoom) < 0.01 && zoomState.zoomLabel === `${Math.round(zoomState.viewport.zoom * 100)}%`, `zoom=${zoomedIn.toFixed(3)}->${zoomState.viewport.zoom.toFixed(3)}`)
  await clickSelector(pageId, '#fit-btn')
  zoomState = await getState(pageId)
  check('fit button restores medium 100% view', Math.abs(zoomState.viewport.zoom - 1) < 0.0005 && zoomState.zoomLabel === '100%', `zoom=${zoomState.viewport.zoom.toFixed(4)}`)

  // Keyboard zoom shortcuts (real key presses) and fit.
  await realKey(pageId, '+')
  zoomState = await getState(pageId)
  const plusZoom = zoomState.viewport.zoom
  check('+ key zooms in and syncs label', plusZoom > 1.1 && zoomState.zoomLabel === `${Math.round(plusZoom * 100)}%`, `zoom=${plusZoom.toFixed(3)} label=${zoomState.zoomLabel}`)
  await realKey(pageId, '-')
  zoomState = await getState(pageId)
  check('- key zooms out', zoomState.viewport.zoom < plusZoom, `zoom=${plusZoom.toFixed(3)}->${zoomState.viewport.zoom.toFixed(3)}`)
  await realKey(pageId, '+')
  await realKey(pageId, 'f')
  zoomState = await getState(pageId)
  check('F key fits the board', Math.abs(zoomState.viewport.zoom - 1) < 0.0005 && zoomState.zoomLabel === '100%', `zoom=${zoomState.viewport.zoom.toFixed(4)}`)

  // Click accuracy at zoom ~1.2.
  await clickSelector(pageId, '#zoom-in')
  await sleep(100)
  let acc = await findVisibleCell(pageId, 'hiddenNonMine')
  check('visible hidden non-mine cell available at 120%', acc !== null)
  if (acc) {
    const sc = evalExpr(
      pageId,
      `(() => {
        const h = window.__minesweeper
        const r = document.getElementById('board').getBoundingClientRect()
        return h.getRenderer().screenToCell(${acc.x} - r.left, ${acc.y} - r.top)
      })()`,
    )
    await clickPoint(pageId, acc.x, acc.y, 'left')
    await sleep(120)
    const cell = await getCell(pageId, acc.row, acc.col)
    check('click maps to the exact cell at 120% zoom', sc.row === acc.row && sc.col === acc.col && cell.visual === 'revealed', `target=(${acc.row},${acc.col}) hit=${JSON.stringify(sc)} visual=${cell.visual}`)
  }

  // Hover highlight changes canvas without mutating state.
  const hoverTarget = await findVisibleCell(pageId, 'hidden')
  if (hoverTarget) {
    const beforeHover = await getState(pageId)
    const pxA = await sampleCanvas(pageId)
    await moveMouse(pageId, hoverTarget.x, hoverTarget.y)
    await sleep(90)
    const pxB = await sampleCanvas(pageId)
    const afterHover = await getState(pageId)
    check('hover highlights without mutating game state', pxB.checksum !== pxA.checksum && afterHover.version === beforeHover.version, `checksum ${pxA.checksum}->${pxB.checksum} version=${beforeHover.version}->${afterHover.version}`)
  }

  // Zoom to ~3x for wheel-anchor + pan + click accuracy.
  await clickSelector(pageId, '#fit-btn')
  for (let i = 0; i < 6; i++) {
    await clickSelector(pageId, '#zoom-in')
    await sleep(35)
  }
  zoomState = await getState(pageId)
  check('zoom-in 6× reaches ~299% on medium', zoomState.viewport.zoom > 2.9 && zoomState.zoomLabel === `${Math.round(zoomState.viewport.zoom * 100)}%`, `zoom=${zoomState.viewport.zoom.toFixed(3)} label=${zoomState.zoomLabel}`)
  const medAnchor = await cellPoint(pageId, 5, 5)
  if (medAnchor.inside) {
    const beforeAnchor = await wheelAnchorInfo(pageId, medAnchor.x, medAnchor.y)
    await wheelAt(pageId, medAnchor.x, medAnchor.y, 120) // zoom out from ~3.0 to ~2.68 (still both axes pannable)
    const afterAnchor = await wheelAnchorInfo(pageId, medAnchor.x, medAnchor.y)
    check('wheel zoom on medium preserves cursor anchor when pannable', afterAnchor.vp.zoom < beforeAnchor.vp.zoom && Math.abs(afterAnchor.boardPoint.x - beforeAnchor.boardPoint.x) < 0.75 && Math.abs(afterAnchor.boardPoint.y - beforeAnchor.boardPoint.y) < 0.75, `zoom ${beforeAnchor.vp.zoom.toFixed(3)}->${afterAnchor.vp.zoom.toFixed(3)} dx=${Math.abs(afterAnchor.boardPoint.x - beforeAnchor.boardPoint.x).toFixed(3)}`)
  }

  // Drag pan at high zoom: viewport changes, no reveal; then click accuracy after pan.
  const medDrag = await findVisibleCell(pageId, 'hidden')
  if (medDrag) {
    const beforeDrag = await getState(pageId)
    await dragMouse(pageId, medDrag.x, medDrag.y, medDrag.x + 60, medDrag.y + 40)
    const afterDrag = await getState(pageId)
    check('medium drag pan moves viewport without revealing', (Math.abs(afterDrag.viewport.x - beforeDrag.viewport.x) > 0.01 || Math.abs(afterDrag.viewport.y - beforeDrag.viewport.y) > 0.01) && afterDrag.version === beforeDrag.version && afterDrag.revealedCount === beforeDrag.revealedCount, `version=${beforeDrag.version}->${afterDrag.version} vp=${beforeDrag.viewport.x.toFixed(1)},${beforeDrag.viewport.y.toFixed(1)} -> ${afterDrag.viewport.x.toFixed(1)},${afterDrag.viewport.y.toFixed(1)}`)
    const accPan = await findVisibleCell(pageId, 'hiddenNonMine')
    if (accPan) {
      const pre = await getState(pageId)
      await clickPoint(pageId, accPan.x, accPan.y, 'left')
      await sleep(120)
      const cell = await getCell(pageId, accPan.row, accPan.col)
      const post = await getState(pageId)
      check('click accuracy holds after 3x zoom and pan', cell.visual === 'revealed' && post.version > pre.version, `target=(${accPan.row},${accPan.col}) visual=${cell.visual}`)
    }
  }

  // Zoom out below 100% at fit and check click accuracy.
  await clickSelector(pageId, '#fit-btn')
  await clickSelector(pageId, '#zoom-out')
  await clickSelector(pageId, '#zoom-out')
  const lowZoom = await getState(pageId)
  const lowTarget = await findVisibleCell(pageId, 'hiddenNonMine')
  check('zoomed-out medium (~69%) exposes a hidden non-mine cell', lowZoom.viewport.zoom < 0.8 && lowTarget !== null, `zoom=${lowZoom.viewport.zoom.toFixed(3)}`)
  if (lowTarget) {
    await clickPoint(pageId, lowTarget.x, lowTarget.y, 'left')
    await sleep(120)
    const cell = await getCell(pageId, lowTarget.row, lowTarget.col)
    check('click accuracy holds zoomed out below 100%', cell.visual === 'revealed', `target=(${lowTarget.row},${lowTarget.col}) visual=${cell.visual}`)
  }

  // Drag threshold: <5px wiggle releases as a click; >5px pans (tested above).
  await clickSelector(pageId, '#restart-btn')
  await sleep(120)
  const wigglePoint = await cellPoint(pageId, 4, 4)
  const preWiggle = await getState(pageId)
  await dragMouse(pageId, wigglePoint.x, wigglePoint.y, wigglePoint.x + 2, wigglePoint.y + 2, 2)
  const postWiggle = await getState(pageId)
  const wiggleCell = await getCell(pageId, 4, 4)
  check('sub-5px wiggle still counts as a reveal click (not a pan)', postWiggle.status === 'playing' && postWiggle.version > preWiggle.version && wiggleCell.visual === 'revealed' && Math.abs(postWiggle.viewport.x - preWiggle.viewport.x) < 0.001 && Math.abs(postWiggle.viewport.y - preWiggle.viewport.y) < 0.001, `version=${preWiggle.version}->${postWiggle.version} visual=${wiggleCell.visual}`)
  await collectConsole(pageId, 'zoom-pan')

  // ---------------------------------------------------------------------------
  // Responsive: narrow 480×800 then back to wide 1200×700
  // ---------------------------------------------------------------------------
  await clickSelector(pageId, '#presets button[data-preset="medium"]')
  await sleep(150)
  await setViewport(pageId, NARROW.width, NARROW.height, NARROW.scale, 550)
  dom = await getDom(pageId)
  const narrowPx = await sampleCanvas(pageId)
  const narrowOverflow = dom.overflow
  const narrowNoOverflow = narrowOverflow.docScrollW <= narrowOverflow.docClientW + 1 && narrowOverflow.docScrollH <= narrowOverflow.docClientH + 1 && narrowOverflow.bodyScrollW <= narrowOverflow.innerW + 1 && narrowOverflow.bodyScrollH <= narrowOverflow.innerH + 1
  check('narrow 480×800 has no horizontal/vertical overflow or scrollbars', narrowNoOverflow, JSON.stringify(narrowOverflow))
  check('narrow toolbar wraps to multiple rows', dom.toolbar.height > 70, `toolbarHeight=${dom.toolbar.height.toFixed(1)} width=${dom.toolbar.width.toFixed(1)}`)
  check('narrow toolbar controls and preset buttons stay in viewport', dom.controlsInViewport && dom.presets.every((p) => p.left >= -0.5 && p.right <= dom.viewport.w + 0.5 && p.width > 0), `presets=${dom.presets.map((p) => p.right.toFixed(0)).join(',')} vw=${dom.viewport.w}`)
  check('narrow canvas fills remaining wrap and backing matches DPR 2', Math.abs(dom.canvas.rect.width - dom.wrap.width) <= 1.5 && Math.abs(dom.canvas.rect.height - dom.wrap.height) <= 1.5 && dom.canvas.w === Math.round(dom.canvas.clientW * dom.dpr) && dom.canvas.h === Math.round(dom.canvas.clientH * dom.dpr) && dom.wrap.height > 250, `canvas=${dom.canvas.rect.width.toFixed(1)}×${dom.canvas.rect.height.toFixed(1)} wrap=${dom.wrap.width.toFixed(1)}×${dom.wrap.height.toFixed(1)} backing=${dom.canvas.w}×${dom.canvas.h} client=${dom.canvas.clientW}×${dom.canvas.clientH}`)
  check('narrow footer stays inside viewport', dom.footer.bottom <= dom.viewport.h + 1, `footerBottom=${dom.footer.bottom.toFixed(1)} vh=${dom.viewport.h}`)
  check('narrow canvas renders non-blank', narrowPx.nonBg > narrowPx.count * 0.05 && narrowPx.light > narrowPx.count * 0.02 && narrowPx.colors >= 4, `samples=${narrowPx.count} nonBg=${narrowPx.nonBg} light=${narrowPx.light}`)
  await assertBoardFits(pageId, 'narrow fit-on-resize')
  shot = await screenshot(pageId, '09-narrow')
  check('narrow screenshot captured', Boolean(shot), shot || '')

  await setViewport(pageId, WIDE.width, WIDE.height, WIDE.scale, 550)
  dom = await getDom(pageId)
  const widePx = await sampleCanvas(pageId)
  const wideOverflow = dom.overflow
  const wideNoOverflow = wideOverflow.docScrollW <= wideOverflow.docClientW + 1 && wideOverflow.docScrollH <= wideOverflow.docClientH + 1 && wideOverflow.bodyScrollW <= wideOverflow.innerW + 1 && wideOverflow.bodyScrollH <= wideOverflow.innerH + 1
  check('wide 1200×700 resize has no overflow and canvas fills wrap', wideNoOverflow && Math.abs(dom.canvas.rect.width - dom.wrap.width) <= 1.5 && Math.abs(dom.canvas.rect.height - dom.wrap.height) <= 1.5 && dom.controlsInViewport, JSON.stringify(wideOverflow))
  check('wide resize re-renders non-blank canvas', widePx.nonBg > widePx.count * 0.05 && widePx.light > widePx.count * 0.02 && widePx.colors >= 4, `nonBg=${widePx.nonBg} light=${widePx.light}`)
  await assertBoardFits(pageId, 'wide fit-on-resize')
  shot = await screenshot(pageId, '10-wide')
  check('wide screenshot captured', Boolean(shot), shot || '')
  await collectConsole(pageId, 'responsive')

  // ---------------------------------------------------------------------------
  // Console errors/warnings across the whole run
  // ---------------------------------------------------------------------------
  await collectConsole(pageId, 'final')
  const uniqueConsole = []
  const seenConsole = new Set()
  for (const item of consoleFindings) {
    const key = `${item.level}:${item.text}`
    if (seenConsole.has(key)) continue
    seenConsole.add(key)
    uniqueConsole.push(item)
  }
  check('no console errors or warnings during the whole run', uniqueConsole.length === 0, uniqueConsole.slice(0, 5).map((e) => `${e.label} ${e.level}: ${e.text}`).join(' || '))
}

let fatal = null
try {
  await main()
} catch (err) {
  fatal = err
  console.error(`\nFATAL: ${err && err.message ? err.message : err}`)
} finally {
  if (pageId) {
    try {
      if (originalStats === null) {
        evalExpr(pageId, `(() => { localStorage.removeItem(${JSON.stringify(STATS_KEY)}); return true })()`)
      } else if (typeof originalStats === 'string') {
        evalExpr(
          pageId,
          `(() => { localStorage.setItem(${JSON.stringify(STATS_KEY)}, ${JSON.stringify(originalStats)}); return true })()`,
        )
      }
    } catch {
      /* tab may already be gone */
    }
  }
  if (pageId && !KEEP_TAB) {
    try {
      orca(['tab', 'close', '--page', pageId, '--json'])
    } catch (err) {
      console.error(`warning: could not close tab ${pageId}: ${err.message || err}`)
    }
  } else if (pageId && KEEP_TAB) {
    console.log(`kept browser tab open: ${pageId}`)
  }
  const failed = checks.filter((c) => !c.ok)
  console.log(`\nScreenshots: ${SHOT_DIR}`)
  console.log(
    `Summary: ${checks.length - failed.length}/${checks.length} checks passed` +
      (fatal ? ' (fatal error)' : ''),
  )
  if (failed.length > 0) {
    console.log('Failed checks:')
    for (const f of failed) console.log(`  - ${f.name}${f.detail ? ` — ${f.detail}` : ''}`)
  }
}

if (fatal || checks.some((c) => !c.ok)) process.exit(1)
