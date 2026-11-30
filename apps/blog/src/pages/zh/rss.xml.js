import { feed } from '../../lib/routes';

export const GET = (context) => feed(context, 'zh');
