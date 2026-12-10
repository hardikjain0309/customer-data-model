import { createMetric, deleteMetric, deleteMetrics, getMetric, listMetrics, updateMetric } from '../mock/api'
import type { MetricInput, MetricView, MetricWriteResult, WriteResult } from './types'

export class MetricsService {
  list(): Promise<MetricView[]> {
    return listMetrics()
  }

  get(metricId: string): Promise<MetricView> {
    return getMetric(metricId)
  }

  create(input: MetricInput): Promise<MetricWriteResult> {
    return createMetric(input)
  }

  update(metricId: string, input: MetricInput): Promise<MetricWriteResult> {
    return updateMetric(metricId, input)
  }

  /** Tables that use the metric lose the columns it supplies. */
  remove(metricId: string): Promise<WriteResult> {
    return deleteMetric(metricId)
  }

  /** All or nothing. */
  removeMany(metricIds: string[]): Promise<WriteResult> {
    return deleteMetrics(metricIds)
  }
}

export const metricsService = new MetricsService()
