import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
  Alert,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { formatTraceForShare } from '../../utils/errorLogger';

/**
 * Fallback UI component displayed when an ErrorBoundary catches an error
 */
export default function ErrorFallback({
  error,
  errorInfo = null,
  context = 'Application',
  onReset,
}) {
  const [showDetails, setShowDetails] = useState(false);

  const errorMessage = error?.message || (typeof error === 'string' ? error : 'An unexpected error occurred.');
  const errorStack = error?.stack || 'No JS stack trace available.';
  const componentStack = errorInfo?.componentStack || '';

  const handleShareTrace = async () => {
    try {
      const traceReport = formatTraceForShare(error, errorInfo, context);
      const result = await Share.share({
        title: 'Fleet App - Error Trace Report',
        message: traceReport,
      });

      if (result.action === Share.sharedAction) {
        if (result.activityType) {
          // Shared with activity type of result.activityType
        } else {
          // Shared
        }
      }
    } catch (err) {
      Alert.alert('Share Failed', err.message || 'Unable to share error trace.');
    }
  };

  return (
    <View style={styles.outerContainer}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.iconContainer}>
          <MaterialIcons name="error-outline" size={64} color="#dc2626" />
        </View>

        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.subtitle}>
          The application encountered an unexpected error in{' '}
          <Text style={styles.contextBadge}>{context}</Text>.
        </Text>

        <View style={styles.messageBox}>
          <Text style={styles.messageLabel}>Error Message:</Text>
          <Text style={styles.messageText}>{errorMessage}</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonRow}>
          {onReset && (
            <TouchableOpacity
              style={[styles.button, styles.primaryButton]}
              onPress={onReset}
              activeOpacity={0.8}
            >
              <MaterialIcons name="refresh" size={20} color="#ffffff" style={styles.buttonIcon} />
              <Text style={styles.primaryButtonText}>Try Again</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.button, styles.secondaryButton]}
            onPress={handleShareTrace}
            activeOpacity={0.8}
          >
            <MaterialIcons name="share" size={18} color="#9f2779" style={styles.buttonIcon} />
            <Text style={styles.secondaryButtonText}>Share Trace</Text>
          </TouchableOpacity>
        </View>

        {/* Toggle Detailed Trace */}
        <TouchableOpacity
          style={styles.detailsToggle}
          onPress={() => setShowDetails(!showDetails)}
          activeOpacity={0.7}
        >
          <Text style={styles.detailsToggleText}>
            {showDetails ? 'Hide Stack Trace' : 'View Stack Trace'}
          </Text>
          <MaterialIcons
            name={showDetails ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
            size={22}
            color="#4b5563"
          />
        </TouchableOpacity>

        {showDetails && (
          <View style={styles.traceContainer}>
            {componentStack ? (
              <>
                <Text style={styles.traceHeader}>Component Stack:</Text>
                <ScrollView horizontal style={styles.horizontalScroll}>
                  <Text style={styles.traceText}>{componentStack.trim()}</Text>
                </ScrollView>
              </>
            ) : null}

            <Text style={[styles.traceHeader, componentStack ? { marginTop: 12 } : null]}>
              Call Stack:
            </Text>
            <ScrollView horizontal style={styles.horizontalScroll}>
              <Text style={styles.traceText}>{errorStack.trim()}</Text>
            </ScrollView>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  contextBadge: {
    fontWeight: '600',
    color: '#0f172a',
  },
  messageBox: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
  },
  messageLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991b1b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: '#7f1d1d',
    fontWeight: '500',
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 16,
  },
  button: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#9f2779',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#9f2779',
  },
  secondaryButtonText: {
    color: '#9f2779',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonIcon: {
    marginRight: 6,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 10,
  },
  detailsToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4b5563',
    marginRight: 4,
  },
  traceContainer: {
    width: '100%',
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 14,
    marginTop: 6,
  },
  traceHeader: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  horizontalScroll: {
    maxHeight: 250,
  },
  traceText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontFamily: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
    lineHeight: 18,
  },
});
