import { labFormatters, upToOneDecimal, videoTokens } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['seconds', 'fps', 'width', 'height', 'patch', 'merge', 'temporal', 'context'] as const
const BLANK = { frames: '—', groups: '—', pergroup: '—', perframe: '—', total: '—', share: '—', verdict: '' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'video-tokens', NAMES, BLANK, (locale, ds) => {
    const { whole, oneDecimal } = labFormatters(locale)
    const perFrameFormat = upToOneDecimal(locale)
    const verdicts = ds('verdict')
    return ([seconds, fps, width, height, patch, merge, temporal, context]) => {
      const result = videoTokens({ seconds, fps, width, height, patch, merge, temporal, context })
      return result === null ? null : {
        out: {
          frames: whole.format(result.frames),
          groups: whole.format(result.groups),
          pergroup: whole.format(result.perGroup),
          perframe: perFrameFormat.format(result.perFrame),
          total: whole.format(result.total),
          share: `${oneDecimal.format(result.share)}%`,
          verdict: verdicts[result.verdict] ?? '',
        },
      }
    }
  })
}
