import { getDashboard } from '../mock/api'
import type { DashboardSnapshot } from './types'

export class DashboardService {
  snapshot(): Promise<DashboardSnapshot> {
    return getDashboard()
  }
}

export const dashboardService = new DashboardService()
