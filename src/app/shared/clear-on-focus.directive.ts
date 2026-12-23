import { Directive, ElementRef, HostListener, booleanAttribute, forwardRef, inject, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Directive({
  selector: 'input[appClearOnFocus]',
})
export class ClearOnFocusDirective {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  /** Keeps other values, selected so that typing replaces them. */
  readonly clearOnlyZero = input(false, { transform: booleanAttribute });

  @HostListener('focus')
  clear(): void {
    if (this.clearOnlyZero() && this.input.value !== '' && Number(this.input.value) !== 0) {
      this.input.select();
      return;
    }
    this.input.value = '';
    this.input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

@Directive({
  selector: 'input[type=number][appClearOnFocus]',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => ClearOnFocusNumberAccessor),
    multi: true,
  }],
})
export class ClearOnFocusNumberAccessor implements ControlValueAccessor {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private cleared = false;
  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    // The score model normalizes an empty input to zero; keep the editor blank until blur.
    this.input.value = this.cleared && value === 0 ? '' : String(value ?? '');
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  @HostListener('input')
  update(): void {
    const value = this.input.value;
    this.cleared = value === '';
    this.onChange(value === '' ? null : Number(value));
  }

  @HostListener('blur')
  restoreEmptyNumber(): void {
    this.cleared = false;
    if (this.input.value === '') {
      this.input.value = '0';
      this.onChange(0);
    }
    this.onTouched();
  }
}
