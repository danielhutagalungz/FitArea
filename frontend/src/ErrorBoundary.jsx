import { Component } from "react"
import ErrorPage from "./pages/ErrorPage"

/* Menangkap error render React dan menampilkan halaman 500. */
export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error(error, info) }
  render() {
    return this.state.error ? <ErrorPage code={500} /> : this.props.children
  }
}
