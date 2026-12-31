import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { ErrorNote } from './ui'

/** Saves the doctor's report as a PDF file on this device. */
export default function DownloadReport({ assessment, person, className = 'btn' }) {
  const save = useMutation({
    mutationFn: async () => {
      const { downloadReport } = await import('../lib/pdf')
      await downloadReport(assessment, person)
    },
  })
  return (
    <>
      <button className={className} disabled={save.isPending} onClick={() => save.mutate()}><Download size={19} aria-hidden /> {save.isPending ? 'Making your PDF…' : 'Download PDF'}</button>
      {save.isSuccess && <span className="small muted" role="status">Saved. Look in your downloads.</span>}
      {save.isError && <ErrorNote error="The PDF couldn’t be made. Check your connection and try again, or use Print." />}
    </>
  )
}
