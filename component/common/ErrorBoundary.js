import React, { Component, useEffect } from 'react';
import ErrorFallback from './ErrorFallback';
import { logError } from '../../utils/errorLogger';

/**
 * React Error Boundary Class Component
 * Catches JavaScript errors anywhere in their child component tree,
 * logs full error trace (JS stack & component stack), and displays a fallback UI.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });

    const context = this.props.context || 'ErrorBoundary';
    // Log structured trace to console and persist to AsyncStorage
    logError(error, errorInfo, context);

    // Call optional external error listener / analytics callback
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, errorInfo);
    }
  }

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });

    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      const { fallback, context } = this.props;

      if (typeof fallback === 'function') {
        return fallback(this.state.error, this.resetError);
      }

      if (fallback && React.isValidElement(fallback)) {
        return fallback;
      }

      return (
        <ErrorFallback
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          context={context || 'Application'}
          onReset={this.resetError}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Expo Router Route-Level Error Boundary
 * Expo Router looks for exported `ErrorBoundary` component in route/layout files.
 */
export function RouteErrorBoundary(props) {
  const { error, retry } = props;

  useEffect(() => {
    if (error) {
      logError(error, null, 'ExpoRouterRoute');
    }
  }, [error]);

  return (
    <ErrorFallback
      error={error}
      context="Route Error"
      onReset={retry}
    />
  );
}

/**
 * High-Order Component to wrap any component with an ErrorBoundary
 */
export function withErrorBoundary(WrappedComponent, boundaryProps = {}) {
  const WithErrorBoundaryWrapper = (props) => (
    <ErrorBoundary {...boundaryProps}>
      <WrappedComponent {...props} />
    </ErrorBoundary>
  );

  WithErrorBoundaryWrapper.displayName = `WithErrorBoundary(${
    WrappedComponent.displayName || WrappedComponent.name || 'Component'
  })`;

  return WithErrorBoundaryWrapper;
}
