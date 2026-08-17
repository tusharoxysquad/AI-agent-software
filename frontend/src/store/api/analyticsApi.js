import { baseApi } from './baseApi';

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOverallStats: builder.query({
      query: () => '/analytics/stats',
      providesTags: ['Analytics'],
    }),
    getCallsOverTime: builder.query({
      query: (params = {}) => ({ url: '/analytics/calls-over-time', params }),
      providesTags: ['Analytics'],
    }),
    getOutcomeDistribution: builder.query({
      query: (params = {}) => ({ url: '/analytics/outcomes', params }),
      providesTags: ['Analytics'],
    }),
    getCampaignPerformance: builder.query({
      query: () => '/analytics/campaign-performance',
      providesTags: ['Analytics'],
    }),
    getDurationStats: builder.query({
      query: (params = {}) => ({ url: '/analytics/duration', params }),
      providesTags: ['Analytics'],
    }),
  }),
});

export const {
  useGetOverallStatsQuery,
  useGetCallsOverTimeQuery,
  useGetOutcomeDistributionQuery,
  useGetCampaignPerformanceQuery,
  useGetDurationStatsQuery,
} = analyticsApi;
