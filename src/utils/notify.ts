import toast from 'react-hot-toast'

const canNotify = (): boolean => typeof window !== 'undefined'

export function notifySuccess(message: string): void {
  if (canNotify()) toast.success(message)
}

export function notifyError(message: string): void {
  if (canNotify()) toast.error(message)
}

export function notifyInfo(message: string): void {
  if (canNotify()) toast(message)
}
