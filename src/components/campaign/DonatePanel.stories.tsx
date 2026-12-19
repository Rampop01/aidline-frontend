import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';

import { DonatePanel } from './DonatePanel';
import { panelCampaign, panelStoryDecorator } from './panelStorybook';

const meta = {
  title: 'Campaign/DonatePanel',
  component: DonatePanel,
  decorators: [panelStoryDecorator],
  args: { campaign: panelCampaign },
  parameters: {
    docs: {
      description: {
        component:
          'Offline wallet, API and contract fixtures. Use the Theme toolbar to view every state in light or dark mode. Transaction stories stay at the named phase after submitting the form.',
      },
    },
  },
} satisfies Meta<typeof DonatePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Disconnected: Story = {
  parameters: { panel: { connected: false } },
};

export const ConnectedWithPresets: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '100' }));
    await expect(canvas.getByLabelText('Amount')).toHaveValue('100');
    await expect(canvas.getByRole('button', { name: /^Donate 100/ })).toBeEnabled();
  },
};

export const InvalidAmount: Story = {
  play: async ({ canvas, userEvent }) => {
    const amount = canvas.getByLabelText('Amount');
    await userEvent.clear(amount);
    await userEvent.type(amount, '0');
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(canvas.getByRole('button', { name: 'Donate' })).toBeDisabled();
  },
};

export const PledgeMode: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Pledge' }));
    await expect(canvas.getByLabelText('Pledged amount')).toHaveValue('50');
    await expect(canvas.getByRole('button', { name: /^Create pledge/ })).toBeEnabled();
    await expect(canvas.getByLabelText('Have an existing pledge ID?')).toBeVisible();
  },
};

export const WrongNetwork: Story = {
  parameters: { panel: { wrongNetwork: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /^Donate 50/ })).toBeDisabled();
    await expect(canvas.getByRole('status')).toHaveTextContent('Switch your wallet');
  },
};

const submitDonation: Story['play'] = async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole('button', { name: /^Donate 50/ }));
  await expect(await canvas.findByRole('list', { name: 'Transaction progress' })).toBeVisible();
};

export const Preparing: Story = {
  parameters: { panel: { transaction: { phase: 'preparing' } } },
  play: submitDonation,
};

export const Prepared: Story = {
  parameters: { panel: { transaction: { phase: 'prepared', fee: '0.00001' } } },
  play: submitDonation,
};

export const Signing: Story = {
  parameters: { panel: { transaction: { phase: 'signing' } } },
  play: submitDonation,
};

export const Submitting: Story = {
  parameters: { panel: { transaction: { phase: 'submitting' } } },
  play: submitDonation,
};

export const Confirming: Story = {
  parameters: { panel: { transaction: { phase: 'confirming' } } },
  play: submitDonation,
};

export const Syncing: Story = {
  parameters: { panel: { transaction: { phase: 'syncing' } } },
  play: submitDonation,
};

export const Done: Story = {
  play: async (context) => {
    await submitDonation(context);
    await expect(context.canvas.getByRole('status')).toHaveTextContent('Thank you. 50');
  },
};

export const TransactionError: Story = {
  parameters: {
    panel: {
      transaction: { phase: 'error', message: 'Signing was declined.', failedAt: 'sign' },
    },
  },
  play: async (context) => {
    await submitDonation(context);
    await expect(context.canvas.getByRole('alert')).toHaveTextContent('Signing was declined.');
  },
};
