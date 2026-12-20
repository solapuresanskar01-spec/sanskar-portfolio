function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <p>© {year} Sanskar Solapure</p>
      <a href="#home">Back to top</a>
    </footer>
  )
}

export default Footer
