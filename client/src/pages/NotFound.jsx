import { UiText } from '../context/I18nContext'
import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import { Button } from '../components/ui'
import { Seo } from '../components/Seo'

export function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sand p-6 text-center text-ink dark:bg-[#0d1710] dark:text-sand">
      <Seo title="Page Not Found | Business Craft Guide" description="The requested page could not be found." noindex />
      <div className="rounded-full bg-pine/10 p-5 text-pine dark:bg-moss/20 dark:text-moss">
        <Compass size={40} />
      </div>
      <h1 className="mt-5 font-serif text-5xl font-bold text-pine dark:text-green-100">404</h1>
      <h2 className="mt-2 font-serif text-2xl font-semibold"><UiText text={"Page Not Found"} /></h2>
      <p className="mt-2 max-w-md text-sm text-ink/70 dark:text-sand/70"> <UiText text={"The destination you are looking for does not exist or has been relocated."} /> </p>
      <div className="mt-6 flex items-center gap-3">
        <Link to="/app">
          <Button><UiText text={"Return to Dashboard"} /></Button>
        </Link>
        <Link to="/">
          <Button variant="ghost">
            <ArrowLeft size={14} className="mr-1 inline" /> <UiText text={"Landing Page"} /> </Button>
        </Link>
      </div>
    </div>
  )
}
