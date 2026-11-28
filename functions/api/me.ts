import { json, type Fn } from '../../shared/server';

export const onRequestGet: Fn = async ({ data }) => json({ user: data.user });
