import type { TokyoWorld } from '@lw/world';
import { useT } from '../hooks';
import { haptic } from '../services';
import { Icon } from './Icon';

/**
 * The jump, under the right thumb while the left one holds the stick. It answers the press, not the release (a click comes only when the
 * finger lifts). On a computer the space bar does the same, and the button says so.
 */
export function JumpButton({ world }: { world: TokyoWorld }) {
  const { t } = useT();
  const jump = () => {
    if (world.jump()) haptic(8);
  };
  return (
    <button
      className="hud-jump glass"
      aria-label={t('hud.jumpLabel')}
      onPointerDown={(e) => {
        if (e.button === 0) jump();
      }}
      // a key, or a screen reader's press: a click that no pointer made
      onClick={(e) => {
        if (e.detail === 0) jump();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Icon name="jump" size={24} stroke={2.4} />
      <span className="hud-jump-word">{t('hud.jump')}</span>
      <kbd className="hud-jump-key">{t('hud.jumpKey')}</kbd>
    </button>
  );
}
