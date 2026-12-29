import { M3eSnackbar } from '@m3e/web/snackbar';

export function showMessage(message: string, duration = 2200) {
  M3eSnackbar.open(message, { duration });
}

export function showError(message: string) {
  M3eSnackbar.open(message, true, { duration: 3600 });
}
