import { Navigate, Outlet, useLocation } from "react-router"
import { useSession } from "@/store/auth"

/** Wrap routes that need a signed-in user. Signed-out visitors go to /login and come back after. */
export function RequireAuth() {
  const session = useSession()
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />
  return <Outlet />
}
