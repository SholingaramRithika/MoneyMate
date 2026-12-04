import { format } from 'date-fns';

/** Today as a local YYYY-MM-DD string. */
export const todayKey = () => format(new Date(), 'yyyy-MM-dd');
