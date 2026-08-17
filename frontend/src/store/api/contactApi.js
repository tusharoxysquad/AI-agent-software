import { baseApi } from './baseApi';

export const contactApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getContacts: builder.query({
      query: (params = {}) => ({ url: '/contacts', params }),
      providesTags: ['Contact'],
    }),
    getContact: builder.query({
      query: (id) => `/contacts/${id}`,
      providesTags: (r, e, id) => [{ type: 'Contact', id }],
    }),
    previewImport: builder.mutation({
      query: (formData) => ({
        url: '/contacts/import/preview',
        method: 'POST',
        body: formData,
      }),
    }),
    confirmImport: builder.mutation({
      query: (formData) => ({
        url: '/contacts/import/confirm',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Contact', 'Campaign'],
    }),
    deleteContact: builder.mutation({
      query: (id) => ({ url: `/contacts/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Contact'],
    }),
  }),
});

export const {
  useGetContactsQuery,
  useGetContactQuery,
  usePreviewImportMutation,
  useConfirmImportMutation,
  useDeleteContactMutation,
} = contactApi;
