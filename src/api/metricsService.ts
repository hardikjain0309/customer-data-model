import { getMetric, listMetrics } from '../mock/api'
import type { MetricView } from './types'

export class MetricsService {
  list(): Promise<MetricView[]> {
    return listMetrics()
  }

  get(metricId: string): Promise<MetricView> {
    return getMetric(metricId)
  }
}

export const metricsService = new MetricsService()
