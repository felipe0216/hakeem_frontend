import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

broadcastResponseToMainFrame().catch((error: unknown) => {
  console.error('Could not complete sign-in', error);
  document.body.querySelector('p')!.textContent =
    'Sign-in could not be completed. Close this page and try again.';
});
