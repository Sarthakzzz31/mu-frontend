import { useCallback, useEffect, useState } from 'react';
import * as storage from '../api/apiClient';

export function useStorageCollection(model, initialFilters = {}) {
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(
    async (overrideFilters) => {
      setLoading(true);
      try {
        const result = await storage.list(model, overrideFilters ?? filters);
        setData(result);
        setError(null);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [model, filters]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    data,
    loading,
    error,
    filters,
    setFilters,
    refresh,
  };
}

export function useRecord(model, id) {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id && id !== 0) {
        setRecord(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const result = await storage.get(model, id);
        if (active) {
          setRecord(result);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [model, id]);

  return { record, loading, error };
}


