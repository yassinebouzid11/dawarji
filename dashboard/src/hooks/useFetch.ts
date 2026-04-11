import { useEffect, useState, useRef, useCallback } from 'react';
import axios from 'axios';

export const useFetch = <T = any,>(
  fetchFn: () => Promise<any>,
  dependencies: any[] = []
) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchFnRef = useRef(fetchFn);

  useEffect(() => {
    fetchFnRef.current = fetchFn;
  }, [fetchFn]);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    console.log("FETCH TRIGGERED");
    try {
      const response = await fetchFnRef.current();
      setData(response.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, []);

useEffect(() => {
  refetch();
}, dependencies); 
 
  return { data, loading, error, refetch };
};
