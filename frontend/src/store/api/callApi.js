import { baseApi } from './baseApi';

export const callApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCalls: builder.query({
      query: (params = {}) => ({ url: '/calls', params }),
      providesTags: ['Call'],
    }),
    getCall: builder.query({
      query: (id) => `/calls/${id}`,
      providesTags: (r, e, id) => [{ type: 'Call', id }],
    }),
    getCallById: builder.query({
      query: (id) => `/calls/${id}`,
      providesTags: (r, e, id) => [{ type: 'Call', id }],
    }),
    retryCall: builder.mutation({
      query: (id) => ({ url: `/calls/${id}/retry`, method: 'POST' }),
      invalidatesTags: ['Call', 'Campaign'],
    }),
    getAgentToken: builder.query({
      query: () => '/agent/token',
    }),
    testAI: builder.mutation({
      query: (data) => ({ url: '/agent/test', method: 'POST', body: data }),
    }),
    getAgentStatus: builder.query({
      query: () => '/agent/status',
    }),
    getHealth: builder.query({
      query: () => ({ url: '/health', baseUrl: import.meta.env.VITE_API_URL?.replace('/api', '') || '' }),
    }),
  }),
});

export const {
  useGetCallsQuery,
  useGetCallQuery,
  useGetCallByIdQuery,
  useRetryCallMutation,
  useGetAgentTokenQuery,
  useTestAIMutation,
  useGetAgentStatusQuery,
  useGetHealthQuery,
} = callApi;
