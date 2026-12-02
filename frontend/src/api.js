const DEPLOYED_API_URL = 'https://job-application-tracker-5n20.onrender.com';

const rawApiUrl = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '')
    : '';

const API_URL = rawApiUrl || (import.meta.env.PROD ? DEPLOYED_API_URL : '');

export default API_URL;
