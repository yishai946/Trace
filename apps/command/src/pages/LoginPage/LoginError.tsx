import styles from './LoginPage.module.css';

interface LoginErrorProps {
  message: string;
  /** On the phone the message has an icon in front of it. */
  phone: boolean;
}

/** The message under the sign-in fields; the fields point at it with `aria-describedby="login-error"`. */
export function LoginError({ message, phone }: LoginErrorProps) {
  return (
    <p className={[styles.error, phone && styles.phoneError].filter(Boolean).join(' ')} id="login-error" role="alert">
      {phone && (
        <svg
          className={styles.errorIcon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6M12 16h.01" />
        </svg>
      )}
      <span>{message}</span>
    </p>
  );
}
