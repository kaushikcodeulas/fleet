import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const STORAGE_KEY = '@fleet_error_logs';
const MAX_STORED_LOGS = 30;

/**
 * Format error and component stack into a structured object
 */
export function formatErrorData(error, errorInfo = null, context = 'General') {
  const timestamp = new Date().toISOString();
  const name = error?.name || 'Error';
  const message = error?.message || (typeof error === 'string' ? error : 'Unknown error occurred');
  const stack = error?.stack || '';
  const componentStack = errorInfo?.componentStack || '';

  return {
    id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp,
    context,
    name,
    message,
    stack,
    componentStack,
    platform: Platform.OS,
    platformVersion: Platform.Version,
  };
}

/**
 * Log error trace to console with clear formatting and persist in AsyncStorage
 */
export async function logError(error, errorInfo = null, context = 'General') {
  const errorData = formatErrorData(error, errorInfo, context);

  // Formatted console logging for developer visibility
  console.error(
    `\n======================= [ERROR BOUNDARY TRACE] =======================\n` +
    `Timestamp: ${errorData.timestamp}\n` +
    `Context:   ${errorData.context}\n` +
    `Platform:  ${errorData.platform} (v${errorData.platformVersion})\n` +
    `Error:     ${errorData.name}: ${errorData.message}\n` +
    (errorData.componentStack
      ? `----------------------- Component Stack Trace -----------------------\n${errorData.componentStack.trim()}\n`
      : '') +
    (errorData.stack
      ? `----------------------- JavaScript Stack Trace -----------------------\n${errorData.stack.trim()}\n`
      : '') +
    `======================================================================\n`
  );

  // Asynchronously persist to AsyncStorage
  try {
    const existingLogsJson = await AsyncStorage.getItem(STORAGE_KEY);
    const existingLogs = existingLogsJson ? JSON.parse(existingLogsJson) : [];
    const updatedLogs = [errorData, ...existingLogs].slice(0, MAX_STORED_LOGS);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedLogs));
  } catch (storageError) {
    console.warn('[errorLogger] Failed to persist error log:', storageError);
  }

  return errorData;
}

/**
 * Retrieve stored error logs
 */
export async function getErrorLogs() {
  try {
    const logsJson = await AsyncStorage.getItem(STORAGE_KEY);
    return logsJson ? JSON.parse(logsJson) : [];
  } catch (e) {
    console.warn('[errorLogger] Failed to retrieve error logs:', e);
    return [];
  }
}

/**
 * Clear all stored error logs
 */
export async function clearErrorLogs() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (e) {
    console.warn('[errorLogger] Failed to clear error logs:', e);
    return false;
  }
}

/**
 * Create a formatted text string of the error suitable for sharing/exporting
 */
export function formatTraceForShare(error, errorInfo = null, context = 'General') {
  const data = formatErrorData(error, errorInfo, context);
  let report = `=== FLEET APP ERROR TRACE REPORT ===\n`;
  report += `Timestamp: ${data.timestamp}\n`;
  report += `Context: ${data.context}\n`;
  report += `Platform: ${data.platform} (v${data.platformVersion})\n`;
  report += `Error: ${data.name}: ${data.message}\n\n`;

  if (data.componentStack) {
    report += `--- Component Stack ---\n${data.componentStack.trim()}\n\n`;
  }

  if (data.stack) {
    report += `--- Call Stack ---\n${data.stack.trim()}\n\n`;
  }

  report += `====================================`;
  return report;
}
