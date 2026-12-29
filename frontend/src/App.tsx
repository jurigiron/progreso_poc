import { Component, type ReactNode } from 'react'
import FilterBar from './components/FilterBar'
import { DisclaimerBar, Footer, Header } from './components/Layout'
import { FilterProvider } from './hooks/useFilters'
import { usePage } from './lib/router'
import About from './views/About'
import Crm from './views/Crm'
import Executive from './views/Executive'
import Market from './views/Market'
import Projects from './views/Projects'
class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null }
  static getDerivedStateFromError(e: Error) { return { error: e.message } }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="mx-auto my-10 max-w-lg rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          Ocurrió un error al mostrar esta vista ({this.state.error}). <button type="button" className="font-semibold underline" onClick={() => this.setState({ error: null })}>Reintentar</button>
        </div>
      )
    }
    return this.props.children
  }
}
export default function App() {
  const [page, go] = usePage()
  return (
    <FilterProvider>
      <a href="#contenido" className="no-print sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-10 focus:z-50 focus:rounded focus:bg-white focus:p-2">Saltar al contenido</a>
      <DisclaimerBar />
      <div className="lg:flex lg:items-start">
        <Header page={page} go={go} />
        <div className="min-w-0 flex-1">
          {page !== 'proyecto' && <div className="no-print"><FilterBar /></div>}
          <Boundary key={page}>
            {page === 'resumen' && <Executive />}
            {page === 'mercado' && <Market />}
            {page === 'proyectos' && <Projects />}
            {page === 'crm' && <Crm />}
            {page === 'proyecto' && <About />}
          </Boundary>
          <Footer />
        </div>
      </div>
    </FilterProvider>
  )
}
