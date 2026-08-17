import { baseApi } from './baseApi';

export const agentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAgentTestToken: builder.query({
      query: (params) => ({
        url: '/agent/token',
        params: params || {},
      }),
    }),
    testAI: builder.mutation({
      query: (data) => ({ url: '/agent/test', method: 'POST', body: data }),
    }),
    getAgentStatus: builder.query({
      query: () => '/agent/status',
    }),
  }),
});

export const {
  useLazyGetAgentTestTokenQuery,
  useGetAgentTestTokenQuery,
  useTestAIMutation,
  useGetAgentStatusQuery,
} = agentApi;
