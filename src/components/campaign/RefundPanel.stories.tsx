import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { RefundPanel } from './RefundPanel';
import { panelCampaign, panelStoryDecorator } from './panelStorybook';

const meta = {
  title: 'Campaign/RefundPanel',
  component: RefundPanel,
  decorators: [panelStoryDecorator],
  args: {
    campaign: { ...panelCampaign, id: 'storybook-refundable', status: 'cancelled' },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Offline wallet, API and contract fixtures. Use the Theme toolbar to view every state in light or dark mode. Reclaim and retry actions also stay offline.',
      },
    },
  },
} satisfies Meta<typeof RefundPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NotConnected: Story = {
  parameters: { panel: { connected: false } },
};

export const NothingGiven: Story = {
  args: { campaign: { ...meta.args.campaign, id: 'storybook-nothing-given' } },
};

export const Refundable: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('button', { name: /^Reclaim 75/ })).toBeEnabled();
  },
};

export const AlreadyRefunded: Story = {
  args: { campaign: { ...meta.args.campaign, id: 'storybook-refunded' } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/You reclaimed/)).toHaveTextContent('75');
    await expect(canvas.queryByRole('button', { name: /^Reclaim/ })).not.toBeInTheDocument();
  },
};

export const ReadFailure: Story = {
  parameters: { panel: { readFailure: true } },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent('could not be loaded');
  },
};
