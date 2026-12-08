<script lang="ts">
  import { onMount } from 'svelte';
  import { WifiOff } from '@lucide/svelte';
  import { useI18n } from '$lib/i18n.svelte';

  const { t } = useI18n();
  let offline = $state(false);

  onMount(() => {
    const update = () => (offline = !navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  });
</script>

<div class="connection-status" role="status">
  {#if offline}
    <WifiOff size={18} aria-hidden="true" />
    <span>{t('You are offline. Reconnect to save changes. Keep this page open to retain your draft.')}</span>
  {/if}
</div>

<style>
  .connection-status:empty {
    display: none;
  }
  .connection-status {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 12px max(20px, env(safe-area-inset-right)) 12px max(20px, env(safe-area-inset-left));
    border-bottom: 1px solid var(--border);
    color: var(--text-strong);
    background: var(--surface);
    font-size: 14px;
    line-height: 1.6;
  }
  .connection-status :global(svg) {
    flex-shrink: 0;
  }
</style>
