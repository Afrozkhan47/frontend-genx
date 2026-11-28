"use client";

import React from "react";
import { logEvent } from "@/lib/logger";
import styles from "./Workspace.module.css";

interface ErrorBoundaryProps {
  readonly scopeName: string;
  readonly children: React.ReactNode;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly message: string;
}

/**
 * Isolated React Error Boundary guarding interactive client subtrees.
 * Class syntax is confined strictly to this boundary because React 18 requires
 * getDerivedStateFromError / componentDidCatch on a component instance.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected component rendering failure.",
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    logEvent("error", "Client component boundary caught error", {
      scope: this.props.scopeName,
      details: {
        message: error.message,
        componentStack: info.componentStack,
      },
    });
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: "" });
  };

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div role="alert" className={styles.alertBanner}>
          <div>
            <strong>{this.props.scopeName} encountered an error:</strong> {this.state.message}
          </div>
          <button type="button" onClick={this.handleReset} className={styles.actionButton}>
            Reload section
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
