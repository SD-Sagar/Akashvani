import { supabase } from '../_lib/supabase.js';
import { authenticateRequest } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { messageId, emoji } = req.body;
  if (!messageId || !emoji) {
    return res.status(400).json({ message: 'messageId and emoji are required' });
  }

  const { data: msg, error } = await supabase
    .from('messages')
    .select('id, reactions')
    .eq('id', messageId)
    .single();

  if (error || !msg) {
    return res.status(404).json({ message: 'Message not found' });
  }

  const reactions = Array.isArray(msg.reactions) ? [...msg.reactions] : [];
  const existingIdx = reactions.findIndex((r) => r.userId === user.id);

  if (existingIdx !== -1) {
    if (reactions[existingIdx].emoji === emoji) {
      reactions.splice(existingIdx, 1);
    } else {
      reactions[existingIdx].emoji = emoji;
    }
  } else {
    reactions.push({ userId: user.id, emoji });
  }

  const { error: updateError } = await supabase
    .from('messages')
    .update({ reactions })
    .eq('id', messageId);

  if (updateError) {
    return res.status(500).json({ message: 'Failed to update reaction' });
  }

  return res.status(200).json({ messageId, reactions });
}
