import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { UpdateBannerComponent } from './update-banner.component';
import { UpdateService } from './update.service';

@Component({ changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class EmptyComponent {}

const page = (version: string) => `<script src="main-${version}.js" type="module"></script>`;

describe('UpdateService', () => {
  let request: jasmine.Spy;
  let marker: HTMLLinkElement;

  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date(2026, 0, 1));
    // Stands for the script of the version that is open. A link, so nothing is downloaded.
    marker = document.createElement('link');
    marker.setAttribute('href', 'main-OLD12345.js');
    document.head.append(marker);
    request = spyOn(window, 'fetch').and.callFake(async () => new Response(page('OLD12345')));
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'next', component: EmptyComponent }])] });
  });

  afterEach(() => {
    marker.remove();
    jasmine.clock().uninstall();
  });

  it('reports an update only when the deployed files changed', async () => {
    const service = TestBed.inject(UpdateService);
    expect(await service.check()).toBeFalse();
    request.and.resolveTo(new Response(page('NEW12345')));
    expect(await service.check()).toBeTrue();
    expect(service.available()).toBeTrue();
    // Known already, so there is no need to ask again.
    await service.check();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('ignores failed requests, error pages and pages without versions', async () => {
    const service = TestBed.inject(UpdateService);
    request.and.rejectWith(new TypeError('offline'));
    expect(await service.check()).toBeFalse();
    request.and.resolveTo(new Response(page('NEW12345'), { status: 500 }));
    expect(await service.check()).toBeFalse();
    request.and.resolveTo(new Response('<p>Wi-Fi sign-in</p>'));
    expect(await service.check()).toBeFalse();
  });

  it('never checks in development, where files have no version', async () => {
    marker.setAttribute('href', 'main.js');
    expect(await TestBed.inject(UpdateService).check()).toBeFalse();
    expect(request).not.toHaveBeenCalled();
  });

  it('checks when the app is opened again or used, but not more than every five minutes', async () => {
    TestBed.inject(UpdateService);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(request).not.toHaveBeenCalled();
    jasmine.clock().mockDate(new Date(2026, 0, 1, 0, 5));
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(request).toHaveBeenCalledTimes(1);
    jasmine.clock().mockDate(new Date(2026, 0, 1, 0, 10));
    await TestBed.inject(Router).navigateByUrl('/next');
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('opens a page that failed to load from the new version, and only then', async () => {
    const service = TestBed.inject(UpdateService);
    const load = spyOn(service, 'load');
    await service.openLatest('/history');
    expect(load).not.toHaveBeenCalled();
    request.and.resolveTo(new Response(page('NEW12345')));
    await service.openLatest('/history');
    expect(load).toHaveBeenCalledOnceWith('/history');
  });

  it('refreshes from the banner', () => {
    const reload = spyOn(TestBed.inject(UpdateService), 'reload');
    const fixture = TestBed.createComponent(UpdateBannerComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('A new version is available.');
    root.querySelector('button')!.click();
    expect(reload).toHaveBeenCalled();
  });
});
