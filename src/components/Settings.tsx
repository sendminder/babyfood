import { useState } from 'react'
import {
  BookHeart,
  Check,
  DatabaseBackup,
  Download,
  FileKey,
  HardDrive,
  HeartPulse,
  Info,
  Settings2,
  Sprout,
  Trash2,
  Upload,
} from 'lucide-react'
import { CookerIcon } from './Cooker'
import { useApp } from '../appContext'
import { clearData, errorText } from '../data/store'
import { today } from '../data/dates'
import { ageOn } from '../data/age'
import type { OpenArchive } from '../data/backup'
import { Problem, RowButton, SheetFrame } from './Common'

export function Settings() {
  const { profile, data, open, close, go, notify, offlineReady, current } = useApp()
  const info = ageOn(profile, current)
  const [clearing, setClearing] = useState(false)
  const [answer, setAnswer] = useState('')
  const [issue, setIssue] = useState('')
  async function erase() {
    if (answer !== '모두 삭제') return
    try {
      await clearData()
      go('today')
      close(true)
      notify('이 브라우저의 일기를 모두 삭제했어요')
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  return (
    <SheetFrame title="설정">
      <div className="stack">
        <div className="profile-summary">
          <img src="./mark.svg" alt="" />
          <div className="flex-text">
            <h2>{profile.nickname || '우리 아기'}</h2>
            <p>
              {profile.checked
                ? [
                    info.label,
                    info.stage,
                    info.supported ? '하루 ' + info.count + '끼' + (info.automatic ? ' (자동)' : '') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : '아직 식단 설정이 없어요.'}
            </p>
          </div>
        </div>
        <section>
          <RowButton onClick={() => open({ type: 'profile' })}>
            <Settings2 />
            아이와 식단 설정
          </RowButton>
          <RowButton onClick={() => open({ type: 'cooker' })}>
            <CookerIcon />
            마이아 마이쿠커
          </RowButton>
          <RowButton onClick={() => open({ type: 'foods' })}>
            <Sprout />
            재료 수첩
          </RowButton>
          <RowButton onClick={() => open({ type: 'history' })}>
            <BookHeart />
            식사와 반응 모아보기
          </RowButton>
          <RowButton onClick={() => open({ type: 'help' })}>
            <HeartPulse />
            이상 반응 도움
          </RowButton>
          <RowButton onClick={() => open({ type: 'source' })}>
            <Info />
            이유식 기준과 출처
          </RowButton>
        </section>
        <div className="info-block">
          <strong className="icon-label">
            <HardDrive size={18} />이 브라우저에만 저장돼요
          </strong>
          <p>
            기록과 사진은 자동 동기화되지 않아요. 비공개 창을 닫거나 사이트 데이터를 지우면 사라질 수 있어요.
          </p>
          <p>
            특히 아이폰은 홈 화면 앱으로 옮길 때 기존 기록이 안 보일 수 있어요. 먼저 백업한 뒤 새 화면에서
            가져오세요.
          </p>
          <small>
            {offlineReady ? '오프라인 준비 완료' : '오프라인 준비 전 · 연결한 상태로 이용해 주세요.'}
          </small>
        </div>
        <button className="primary" onClick={() => open({ type: 'backup' })}>
          <DatabaseBackup size={19} />
          백업과 복원
        </button>
        {!clearing ? (
          <button className="text-link destructive" onClick={() => setClearing(true)}>
            <Trash2 size={16} />이 브라우저의 기록 모두 삭제
          </button>
        ) : (
          <div className="inset danger">
            <strong>기록 {data.meals.length}건과 사진, 설정, 식단, 반응까지 모두 사라져요.</strong>
            <label>
              삭제하려면 ‘모두 삭제’를 입력하세요.
              <input value={answer} onChange={(e) => setAnswer(e.target.value)} />
            </label>
            <div className="split-buttons">
              <button className="secondary" onClick={() => setClearing(false)}>
                취소
              </button>
              <button className="primary red" disabled={answer !== '모두 삭제'} onClick={erase}>
                영구 삭제
              </button>
            </div>
          </div>
        )}
        <Problem text={issue} />
        <small>한입달력 v0.1 · 기기 저장형 개발 버전</small>
      </div>
    </SheetFrame>
  )
}

export function Backup() {
  const { data, close, notify, go, pending } = useApp()
  const [mode, setMode] = useState<'export' | 'restore'>('export')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [file, setFile] = useState<File>()
  const [archive, setArchive] = useState<OpenArchive>()
  const [output, setOutput] = useState<File>()
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [issue, setIssue] = useState('')
  const exporting = mode === 'export'
  function switchMode(value: 'export' | 'restore') {
    setMode(value)
    setPassword('')
    setConfirm('')
    setArchive(undefined)
    setOutput(undefined)
    setAgree(false)
    setProgress(0)
    setIssue('')
    setFile(undefined)
  }
  async function run() {
    if (busy) return
    setProgress(0)
    setBusy(true)
    setIssue('')
    try {
      const backup = await import('../data/backup')
      if (exporting) {
        if (password !== confirm) throw new Error('입력한 암호가 서로 달라요.')
        const blob = await backup.exportArchive(password, setProgress)
        const out = new File([blob], `hanip-${today()}.hanip`, { type: 'application/octet-stream' })
        setOutput(out)
        setPassword('')
        setConfirm('')
      } else if (archive && agree) {
        await backup.restoreArchive(archive)
        close(true)
        go('today')
        notify('백업을 복원했어요')
      } else if (file) {
        const parsed = await backup.openArchive(file, password, setProgress)
        const estimate = await navigator.storage?.estimate?.().catch(() => undefined)
        if (estimate?.usage !== undefined && estimate.quota && estimate.quota - estimate.usage < file.size)
          throw new Error('복원할 여유 공간이 부족해요. 파일을 안전하게 보관하고 공간을 확보해 주세요.')
        setArchive(parsed)
        setPassword('')
      }
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  function download() {
    if (!output) return
    const url = URL.createObjectURL(output)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = output.name
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  async function share() {
    if (!output) return
    try {
      await navigator.share({ files: [output], title: '한입달력 암호 백업' })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setIssue('공유할 수 없어요. 다운로드로 저장해 주세요.')
    }
  }
  return (
    <SheetFrame title="백업과 복원">
      <div className="stack">
        <div className="segment">
          <button aria-pressed={exporting} disabled={busy} onClick={() => switchMode('export')}>
            백업 만들기
          </button>
          <button aria-pressed={!exporting} disabled={busy} onClick={() => switchMode('restore')}>
            기존 기록 가져오기
          </button>
        </div>
        {exporting ? (
          <div className="info-block">
            <b>
              식사 {data.meals.length}건 · 사진 {data.meals.filter((m) => m.photoId).length}장
            </b>
            <p>
              식단과 반응, 아이 설정도 포함해요. 기기를 바꾸거나 홈 화면에 추가하기 전에 암호로 보호한 파일을
              보관하세요.
            </p>
            <p>암호를 잊으면 복구할 수 없어요.{pending ? ' 작성 중인 초안은 포함되지 않아요.' : ''}</p>
          </div>
        ) : (
          <p>
            한입달력에서 만든 .hanip 파일을 열어 먼저 내용을 확인해요. 확인 전까지는 현재 기록이 유지돼요.
          </p>
        )}
        {output ? (
          <div className="stack">
            <p className="icon-label">
              <FileKey size={18} />
              {output.name} · {Math.ceil(output.size / 1024)} KB
            </p>
            <button className="primary" onClick={download}>
              <Download size={19} />
              백업 파일 다운로드
            </button>
            {navigator.canShare?.({ files: [output] }) && (
              <button className="secondary" onClick={share}>
                파일 앱에 저장 또는 공유
              </button>
            )}
            <small>저장 위치에서 파일이 보이는지 확인해 주세요.</small>
          </div>
        ) : archive ? (
          <div className="stack">
            <div className="inset">
              <strong>복원할 내용</strong>
              <p>
                식사 {archive.catalogue.meals.length}건 · 사진 {archive.pictures.length}장
              </p>
              <p>
                식단 {archive.catalogue.plans.length}건 · 반응 {archive.catalogue.observations.length}건
              </p>
              {archive.catalogue.meals.length > 0 && (
                <p>
                  {archive.catalogue.meals.at(-1)?.date} ~ {archive.catalogue.meals[0]?.date}
                </p>
              )}
            </div>
            <label className="checkbox">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              지금 이 브라우저의 식사 {data.meals.length}건을 포함한 모든 기록과 초안을 백업 내용으로
              교체합니다.
            </label>
            <button className="primary" onClick={run} disabled={!agree || busy}>
              <Check size={18} />
              확인하고 복원
            </button>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              void run()
            }}
          >
            {!exporting && (
              <label>
                백업 파일
                <input type="file" onChange={(e) => setFile(e.target.files?.[0])} required />
              </label>
            )}
            <label>
              백업 암호
              <input
                type="password"
                autoComplete={exporting ? 'new-password' : 'off'}
                minLength={8}
                maxLength={256}
                value={password}
                placeholder="8자 이상"
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {exporting && (
              <label>
                암호 확인
                <input
                  type="password"
                  autoComplete="new-password"
                  maxLength={256}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </label>
            )}
            <button className="primary" disabled={busy || (!exporting && !file) || password.length < 8}>
              {exporting ? <FileKey size={18} /> : <Upload size={18} />}
              {exporting ? '암호 백업 만들기' : '파일 확인하기'}
            </button>
          </form>
        )}
        {busy && <p role="status">파일 처리 중 {progress ? progress + '%' : ''} · 화면을 닫지 마세요.</p>}
        <Problem text={issue} />
      </div>
    </SheetFrame>
  )
}
