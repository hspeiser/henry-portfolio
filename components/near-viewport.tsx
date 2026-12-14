"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

// Reserve the full scroll range while the Three.js chunk and the model are deferred.
export default function NearViewport({ children, height }: { children: ReactNode; height: string }) {
  const host = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (!host.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      setMounted(true)
    }, { rootMargin: "800px 0px" })
    observer.observe(host.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={host}>
      {mounted && children}
      <div aria-hidden className="only:block hidden" style={{ height }} />
    </div>
  )
}
