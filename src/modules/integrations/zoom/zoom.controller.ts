import { Request, Response, NextFunction } from 'express';
import { zoomService } from './zoom.service';

export class ZoomController {
  async handleWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const { event, payload } = req.body || {};

      // 1. Endpoint URL Validation (CRC Challenge)
      if (event === 'endpoint.url.validation') {
        const plainToken = payload?.plainToken;
        if (!plainToken) {
          return res.status(400).json({ status: 'error', message: 'Missing plainToken in CRC payload' });
        }
        const crcResponse = await zoomService.handleCrcValidation(plainToken);
        console.log('✅ Zoom Webhook CRC URL Validation challenge answered successfully.');
        return res.status(200).json(crcResponse);
      }

      // 2. Signature Verification for all other events
      const signature = (req.headers['x-zm-signature'] as string) || '';
      const timestamp = (req.headers['x-zm-request-timestamp'] as string) || '';
      const rawBody = (req as any).rawBody || (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));

      const isValid = await zoomService.verifyWebhookSignature(signature, timestamp, rawBody);
      if (!isValid) {
        console.warn('❌ [Zoom Webhook] Invalid signature rejected (401 Unauthorized)');
        return res.status(401).json({
          status: 'error',
          message: 'Unauthorized: Invalid Zoom webhook signature',
        });
      }

      // 3. Handle recording.completed Event
      if (event === 'recording.completed') {
        console.log(`[Zoom Webhook] Received recording.completed event for meeting ID: ${payload?.object?.id}`);
        const result = await zoomService.handleRecordingCompleted(payload);
        return res.status(200).json(result);
      }

      // 4. Default handler for other Zoom events
      return res.status(200).json({
        status: 'ignored',
        message: `Event "${event}" received but not actionable`,
      });
    } catch (error) {
      console.error('[Zoom Webhook Error]:', error);
      next(error);
    }
  }
}

export const zoomController = new ZoomController();
