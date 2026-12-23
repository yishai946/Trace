import { SearcherFieldProfile, type SaveSearcherFieldProfileBody } from '@trace/schemas';
import { apiBaseUrl, apiRequest } from '../api';

const PATH = '/searchers/me/profile';

/** `GET /searchers/me/profile`: the profile the server has (UC-F18). */
export function getFieldProfile(token: string | null, signal?: AbortSignal) {
  return apiRequest(PATH, { baseUrl: apiBaseUrl, token, schema: SearcherFieldProfile, signal });
}

/** `PUT /searchers/me/profile`: replaces the whole profile. */
export function putFieldProfile(token: string, body: SaveSearcherFieldProfileBody) {
  return apiRequest(PATH, { baseUrl: apiBaseUrl, token, method: 'PUT', body, schema: SearcherFieldProfile });
}

/** `DELETE /searchers/me/profile`: deletes every field. */
export function deleteFieldProfile(token: string) {
  return apiRequest(PATH, { baseUrl: apiBaseUrl, token, method: 'DELETE' });
}
