import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const COLORS = [
  ['#cfe0f5', '#173f70'], ['#fbd9bf', '#74340f'], ['#e3d3ee', '#4f2a66'],
  ['#c9e7e4', '#12504c'], ['#f6dce3', '#7a2340'], ['#dfe8c4', '#3f4f12'],
] as const;

/** Decorative round initial for a player. The color follows the name, so it is the same on every page. */
@Component({
  selector: 'app-player-initial',
  template: '{{ initial() }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.background]': 'color()[0]', '[style.color]': 'color()[1]', '[style.--size.px]': 'size()',
  },
  styles: [`
    :host { display: grid; flex: none; place-items: center; width: var(--size); height: var(--size); border-radius: 50%; font-size: calc(var(--size) * .42); font-weight: 700; line-height: 1; }
  `],
})
export class PlayerInitialComponent {
  readonly name = input.required<string>();
  readonly size = input(40);
  readonly initial = computed(() => Array.from(this.name().trim())[0]?.toUpperCase() ?? '?');
  readonly color = computed(() => {
    const sum = Array.from(this.name().trim().toLowerCase()).reduce((total, letter) => total * 31 % 9973 + letter.codePointAt(0)!, 7);
    return COLORS[sum % COLORS.length];
  });
}
