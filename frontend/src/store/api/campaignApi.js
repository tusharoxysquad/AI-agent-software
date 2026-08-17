import { baseApi } from './baseApi';

export const campaignApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCampaigns: builder.query({
      query: (params = {}) => ({ url: '/campaigns', params }),
      providesTags: ['Campaign'],
    }),
    getCampaign: builder.query({
      query: (id) => `/campaigns/${id}`,
      providesTags: (r, e, id) => [{ type: 'Campaign', id }],
    }),
    getCampaignStats: builder.query({
      query: (id) => `/campaigns/${id}/stats`,
      providesTags: (r, e, id) => [{ type: 'Campaign', id: `${id}-stats` }],
    }),
    createCampaign: builder.mutation({
      query: (data) => ({ url: '/campaigns', method: 'POST', body: data }),
      invalidatesTags: ['Campaign'],
    }),
    updateCampaign: builder.mutation({
      query: ({ id, ...data }) => ({ url: `/campaigns/${id}`, method: 'PUT', body: data }),
      invalidatesTags: (r, e, { id }) => [{ type: 'Campaign', id }, 'Campaign'],
    }),
    deleteCampaign: builder.mutation({
      query: (id) => ({ url: `/campaigns/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Campaign'],
    }),
    startCampaign: builder.mutation({
      query: (id) => ({ url: `/campaigns/${id}/start`, method: 'POST' }),
      invalidatesTags: (r, e, id) => [{ type: 'Campaign', id }, 'Campaign'],
    }),
    pauseCampaign: builder.mutation({
      query: (id) => ({ url: `/campaigns/${id}/pause`, method: 'POST' }),
      invalidatesTags: (r, e, id) => [{ type: 'Campaign', id }, 'Campaign'],
    }),
    resumeCampaign: builder.mutation({
      query: (id) => ({ url: `/campaigns/${id}/resume`, method: 'POST' }),
      invalidatesTags: (r, e, id) => [{ type: 'Campaign', id }, 'Campaign'],
    }),
    stopCampaign: builder.mutation({
      query: (id) => ({ url: `/campaigns/${id}/stop`, method: 'POST' }),
      invalidatesTags: (r, e, id) => [{ type: 'Campaign', id }, 'Campaign'],
    }),
  }),
});

export const {
  useGetCampaignsQuery,
  useGetCampaignQuery,
  useGetCampaignStatsQuery,
  useCreateCampaignMutation,
  useUpdateCampaignMutation,
  useDeleteCampaignMutation,
  useStartCampaignMutation,
  usePauseCampaignMutation,
  useResumeCampaignMutation,
  useStopCampaignMutation,
} = campaignApi;
