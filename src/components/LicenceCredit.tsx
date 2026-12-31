import { assetUrl } from '@/lib/library'

export function LicenceCredit() {
  return (
    <div className="licence-credit">
      <a href="https://github.com/toasty-ghost/daFFT" target="_blank" rel="noreferrer">daFFT</a>
      {' © Kyle Marriott · Original code, documentation and artwork under '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="license noreferrer">CC BY 4.0</a>.
      {' Measurements and other third-party material excluded. '}
      <a href="https://github.com/toasty-ghost/daFFT/blob/main/docs/licensing.md" target="_blank" rel="noreferrer">Attribution guide</a>
      {import.meta.env.PROD && <> · <a href={assetUrl('third-party.txt')} target="_blank" rel="noreferrer">Dependency licences</a>
        {' · '}<a href={assetUrl('additional-notices.txt')} target="_blank" rel="noreferrer">Font and other notices</a></>}
    </div>
  )
}
