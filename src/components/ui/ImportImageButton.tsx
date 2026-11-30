import ImageUp from "lucide-solid/icons/image-up"
import { Show, createSignal, onCleanup, onMount } from "solid-js"
import { ActionButton } from "./ActionButton"

const MESSAGE_MS = 4000

type ImportImageButtonProps = {
  label: string
  // Resolves with a short result message, e.g. "Imported 43 values".
  onImport: (file: Blob) => Promise<string>
  // The banner is visible only while empty; the icon button only once there is data.
  variant?: "icon" | "banner"
  empty?: boolean
}

// Screenshot import control; also accepts an image pasted anywhere on the page.
export const ImportImageButton = (props: ImportImageButtonProps) => (
  <Show when={props.variant === "banner" || !props.empty}>
    <ImportImageControl {...props} />
  </Show>
)

const ImportImageControl = (props: ImportImageButtonProps) => {
  const [busy, setBusy] = createSignal(false)
  const [message, setMessage] = createSignal("")
  let input: HTMLInputElement | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  const run = async (file: Blob) => {
    if (busy()) return
    setBusy(true)
    clearTimeout(timer)
    try {
      setMessage(await props.onImport(file))
    } catch {
      setMessage("Could not read the image")
    } finally {
      setBusy(false)
      timer = setTimeout(() => setMessage(""), MESSAGE_MS)
    }
  }

  const banner = () => props.variant === "banner"
  const collapsed = () => banner() && !props.empty

  const handlePaste = (event: ClipboardEvent) => {
    if (collapsed()) return
    const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"))
    if (file) void run(file)
  }

  onMount(() => document.addEventListener("paste", handlePaste))
  onCleanup(() => {
    document.removeEventListener("paste", handlePaste)
    clearTimeout(timer)
  })

  return (
    <div
      class={
        banner()
          ? `grid transition-[grid-template-rows,opacity] duration-300 ${collapsed() ? "pointer-events-none grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`
          : "flex items-center gap-2"
      }
      aria-hidden={collapsed() || undefined}
    >
      <Show when={banner()}>
        <div class="min-h-0 overflow-hidden">
          <button
            type="button"
            tabIndex={collapsed() ? -1 : 0}
            disabled={busy()}
            title={`${props.label} (or paste an image)`}
            onClick={() => input?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const file = Array.from(event.dataTransfer?.files ?? []).find((item) => item.type.startsWith("image/"))
              if (file) void run(file)
            }}
            class="mb-3 flex w-full items-center justify-center gap-3 rounded-xl border-2 border-dashed border-ink/30 bg-white/60 px-4 py-4 text-left text-sm font-semibold text-ink/85 transition hover:border-ink/60 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/30 dark:bg-[#1f3047]/60 dark:text-white/85 dark:hover:border-white/60 dark:hover:bg-[#1f3047]"
          >
            <ImageUp size={22} class="shrink-0" aria-hidden="true" />
            <span>
              {props.label}
              <span class="hidden text-xs font-normal text-ink/60 sm:block dark:text-white/60">
                Click, drop an image, or paste (Ctrl+V)
              </span>
            </span>
          </button>
        </div>
      </Show>
      <Show when={message() && !banner()}>
        <span class="text-[11px] text-ink/60 dark:text-white/60" role="status">
          {message()}
        </span>
      </Show>
      <Show when={!banner()}>
        <ActionButton
          size="icon"
          class="grid place-items-center opacity-60 hover:opacity-100"
          title={`${props.label} (or paste an image)`}
          aria-label={props.label}
          disabled={busy()}
          onClick={() => input?.click()}
        >
          <ImageUp size={14} />
        </ActionButton>
      </Show>
      <input
        ref={input}
        type="file"
        accept="image/*"
        class="hidden"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ""
          if (file) void run(file)
        }}
      />
    </div>
  )
}
