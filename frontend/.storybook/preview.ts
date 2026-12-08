import type { Preview } from '@storybook/angular-vite'
import { applicationConfig } from '@storybook/angular-vite';
import { provideRouter, withDisabledInitialNavigation } from '@angular/router';

// Ensure FEATURES exists to prevent TypeError inside extractArgTypesFromData
(globalThis as any).FEATURES = (globalThis as any).FEATURES || {};
if (typeof (globalThis as any).FEATURES.angularFilterNonInputControls === 'undefined') {
  (globalThis as any).FEATURES.angularFilterNonInputControls = true;
}

const preview: Preview = {
  tags: ['autodocs'],
  decorators: [
    applicationConfig({
      providers: [provideRouter([], withDisabledInitialNavigation())]
    })
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
      expanded: true,
    },
  },
};

export default preview;