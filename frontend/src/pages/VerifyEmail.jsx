import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import API_URL from '../api';

// In-memory map deduplicates simultaneous requests (e.g. React 18 StrictMode double-effect)
// without touching localStorage, sessionStorage, or cookies.
const inFlightVerifications = new Map();

function requestEmailVerification(token) {
    if (inFlightVerifications.has(token)) {
        return inFlightVerifications.get(token);
    }

    const requestPromise = (async () => {
        const response = await fetch(
            `${API_URL}/api/auth/verify-email?token=${encodeURIComponent(token)}`,
            {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                },
            }
        );

        const responseText = await response.text();
        let data = {};

        try {
            data = responseText ? JSON.parse(responseText) : {};
        } catch {
            return {
                ok: false,
                status: 'error',
                message: 'The verification server returned an unexpected response. Please try again later.',
            };
        }

        if (response.ok && data.success) {
            return {
                ok: true,
                status: 'success',
                message: data.message || 'Email verified successfully! You can now log in.',
            };
        }

        const failureStatus =
            data.code === 'EXPIRED_TOKEN'
                ? 'expired'
                : data.code === 'INVALID_TOKEN' || data.code === 'MISSING_TOKEN'
                    ? 'invalid'
                    : 'error';

        return {
            ok: false,
            status: failureStatus,
            message: data.message || `Verification failed (${response.status}).`,
        };
    })().finally(() => {
        inFlightVerifications.delete(token);
    });

    inFlightVerifications.set(token, requestPromise);
    return requestPromise;
}

export default function VerifyEmail() {
    const [searchParams] = useSearchParams();
    const [status, setStatus] = useState('verifying');
    const [message, setMessage] = useState('Verifying your email address...');

    useEffect(() => {
        let isActive = true;
        const rawToken = searchParams.get('token');
        const token = rawToken ? rawToken.trim() : '';

        if (!token) {
            setStatus('invalid');
            setMessage('Invalid verification link. Token is missing.');
            return () => {
                isActive = false;
            };
        }

        setStatus('verifying');
        setMessage('Verifying your email address...');

        requestEmailVerification(token)
            .then((result) => {
                if (!isActive) return;
                setStatus(result.status);
                setMessage(result.message);
            })
            .catch(() => {
                if (!isActive) return;
                setStatus('error');
                setMessage('Unable to connect to the verification server. Please check your connection and try again.');
            });

        return () => {
            isActive = false;
        };
    }, [searchParams]);

    const headingByStatus = {
        verifying: 'Email Verification',
        success: 'Email Verified!',
        expired: 'Verification Link Expired',
        invalid: 'Invalid Verification Link',
        error: 'Verification Failed',
    };

    const alertClass =
        status === 'success'
            ? 'alert alert-success'
            : status === 'verifying'
                ? 'alert alert-info'
                : 'alert alert-danger';

    return (
        <div className="auth-page">
            <div className="auth-card">
                <div className="auth-logo">
                    <div className="auth-logo-icon">💼</div>
                    <div className="auth-logo-text">JobTracker</div>
                </div>

                <h2 className="auth-title">{headingByStatus[status]}</h2>
                <p className="auth-subtitle">
                    {status === 'verifying'
                        ? 'Please wait while we confirm your email address.'
                        : status === 'success'
                            ? 'Your account is now active.'
                            : 'We could not complete your email verification.'}
                </p>

                {status === 'verifying' && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
                        <div className="spinner" />
                    </div>
                )}

                <div className={alertClass} role="status">
                    <span>{message}</span>
                </div>

                {status === 'success' && (
                    <Link to="/login" className="btn btn-primary btn-full btn-lg">
                        Go to Login
                    </Link>
                )}

                {(status === 'expired' || status === 'invalid' || status === 'error') && (
                    <div className="auth-footer">
                        <Link to="/login" className="btn btn-secondary btn-full">
                            Back to Login
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
