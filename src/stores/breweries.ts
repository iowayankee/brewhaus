import { defineStore } from 'pinia';
import ky from 'ky';

export interface Brewery {
  id: string;
  name: string;
  brewery_type?: string;
  street?: string | null;
  address_2?: string | null;
  address_3?: string | null;
  city?: string | null;
  state?: string | null;
  county_province?: string | null;
  postal_code?: string | null;
  country?: string | null;
  longitude?: string | null;
  latitude?: string | null;
  phone?: string | null;
  website_url?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
}

export const useBreweriesStore = defineStore('breweries', {
  state: () => ({
    breweries: [] as Brewery[],
    loading: false as boolean,
    error: null as string | null,
    page: 1 as number,
    perPage: 50 as number,
    hasMore: true as boolean,
    location: { lat: null as string | null, lon: null as string | null },
  }),
  actions: {
    async getCurrentLocation() {
      // Use browser Geolocation API to retrieve current position and store lat lon as strings
      if (typeof window === 'undefined' || !('geolocation' in navigator)) {
        this.error = 'Geolocation is not supported in this environment';
        return null as unknown as GeolocationPosition | null;
      }
      this.error = null;
      return await new Promise<GeolocationPosition | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
              const { latitude, longitude } = pos.coords;
            this.location = {
              lat: String(latitude),
              lon: String(longitude),
            };
            resolve(pos);
          },
          (err) => {
            console.error('getCurrentLocation error:', err);
            this.error = err?.message || 'Failed to get current location';
            resolve(null);
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 30000,
          }
        );
      });
    },
    async fetchBreweries(query?: string) {
      this.loading = true;
      this.error = null;
      try {
        const hasQuery = !!query && query.trim().length > 0;
        const url = hasQuery
          ? 'https://api.openbrewerydb.org/v1/breweries/search'
          : 'https://api.openbrewerydb.org/v1/breweries';
        const searchParams: Record<string, string | number> = {
          page: 1,
          per_page: this.perPage,
        };
        if (hasQuery) searchParams.query = query!.trim();

        const data = await ky
          .get(url, { searchParams })
          .json<Brewery[]>();
        this.page = 1;
        this.breweries = data;
        this.hasMore = data.length === this.perPage;
        return data;
      } catch (err: any) {
        const message = err?.message || 'Failed to fetch breweries... FAILED!';
        console.error('fetchBreweries error:', err);
        this.error = message;
        throw err;
      } finally {
        this.loading = false;
      }
    },
    async fetchNextPage(query?: string) {
      if (this.loading || !this.hasMore) return [] as Brewery[];
      this.loading = true;
      this.error = null;
      try {
        const nextPage = this.page + 1;
        const hasQuery = !!query && query.trim().length > 0;
        const url = hasQuery
          ? 'https://api.openbrewerydb.org/v1/breweries/search'
          : 'https://api.openbrewerydb.org/v1/breweries';
        const searchParams: Record<string, string | number> = {
          page: nextPage,
          per_page: this.perPage,
        };
        if (hasQuery) searchParams.query = query!.trim();

        const data = await ky
          .get(url, { searchParams })
          .json<Brewery[]>();
        this.breweries = [...this.breweries, ...data];
        this.page = nextPage;
        this.hasMore = data.length === this.perPage;
        return data;
      } catch (err: any) {
        const message = err?.message || 'Failed to fetch next breweries page';
        console.error('fetchNextPage error:', err);
        this.error = message;
        throw err;
      } finally {
        this.loading = false;
      }
    },
    clear() {
      this.breweries = [];
      this.error = null;
      this.loading = false;
      this.page = 1;
      this.hasMore = true;
    },
  },
});
