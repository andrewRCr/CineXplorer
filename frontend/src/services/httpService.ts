/**
 * @file httpService.ts
 * @description this file defines a generic, reusable HTTP service class for interacting with a RESTful API.
 * it uses the configured 'apiClient' (Axios instance) to perform the actual HTTP requests,
 * abstracting away the low-level implementation details. its purpose is to provide a clean,
 * consistent, and extensible interface for all CRUD and data-fetching operations.
 */

import apiClient from "./apiClient";
import type { AxiosRequestConfig } from "axios";

/**
 * a generic HTTP service for RESTful API resources.
 * supports all common CRUD operations and paginated requests.
 * this service is decoupled from the shape of the data (entities) it handles.
 */
export type ReadOptions = Pick<
    AxiosRequestConfig,
    "headers" | "shouldReportServerError" | "onEndpointRefusal" | "noOneWaiting"
>;

class HttpService {
    endpoint: string;

    constructor(endpoint: string) {
        this.endpoint = endpoint;
    }

    /**
     * fetch a single entity by ID
     * @param id - the entity's unique identifier
     * @param params - optional query parameters for the read
     */
    get<T>(
        id: string | number,
        params?: Record<string, unknown> | object,
        options?: ReadOptions,
    ) {
        const controller = new AbortController();
        const request = apiClient
            .get<T>(`${this.endpoint}/${id}`, {
                ...options,
                signal: controller.signal,
                params,
            })
            .then((response) => ({ data: response.data }));
        return { request, cancel: () => controller.abort() };
    }

    /**
     * fetch a paginated resource
     * @param params - optional query parameters for pagination, filtering, etc
     */
    getPaginated<T>(
        params?: Record<string, unknown> | object,
        options?: ReadOptions,
    ) {
        const controller = new AbortController();
        const request = apiClient
            .get<T>(this.endpoint, {
                ...options,
                signal: controller.signal,
                params,
            })
            .then((response) => ({ data: response.data }));
        return { request, cancel: () => controller.abort() };
    }

    /**
     * create a new entity
     * @param entity - the data for the new entity
     */
    create<TRequest, TResponse = unknown>(entity: TRequest) {
        return apiClient.post<TResponse>(this.endpoint, entity);
    }

    /**
     * update an existing entity
     * @param id - the unique identifier of the entity to update
     * @param entity - the updated data for the entity
     */
    update<TRequest, TResponse = unknown>(
        id: string | number,
        entity: TRequest,
        config?: AxiosRequestConfig,
    ) {
        return apiClient.patch<TResponse>(
            `${this.endpoint}/${id}`,
            entity,
            config,
        );
    }

    /**
     * remove an entity by its ID
     * @param id - the unique identifier of the entity to remove
     */
    remove(id: string | number) {
        return apiClient.delete(`${this.endpoint}/${id}`);
    }
}

const create = (endpoint: string) => new HttpService(endpoint);

export default create;
