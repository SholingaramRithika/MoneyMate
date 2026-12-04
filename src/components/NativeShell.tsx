import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { hideSplash, initNativeShell } from '../native/lifecycle';

/** Mounts once inside the router: wires the Android back button and hides the splash after the first render. */
export default function NativeShell() {
  const navigate = useNavigate();
  useEffect(() => {
    void initNativeShell(() => navigate('/'));
    void hideSplash();
  }, [navigate]);
  return null;
}
