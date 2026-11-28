import styles from './Nav.module.css'

const LINKS = ['Main', 'Platform', 'Use', 'Cases', 'Integrations', 'Journal', 'Contact']

export default function Nav() {
  return (
    <nav className={styles.nav} data-intro="nav">
      <a href="#" className={styles.logo} aria-label="easylog home">
        <img src="https://assets.uberdesigner.ai/easylog/logo.svg" alt="easylog" width="90" height="30" />
      </a>
      <ul className={`${styles.glass} ${styles.pill}`}>
        {LINKS.map((label) => (
          <li key={label}>
            <a href="#" className={styles.link}>
              {label}
            </a>
          </li>
        ))}
      </ul>
      <button type="button" className={`${styles.glass} ${styles.menu}`}>
        menu
      </button>
    </nav>
  )
}
