import { Component } from 'react';
import { Button } from './ui';

/** Keeps the rest of the site working when one part can't be loaded or breaks. Decoration passes `instead`, and is simply left out. */
export class Guard extends Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  render() {
    if (!this.state.broken) return this.props.children;
    if (this.props.instead !== undefined) return this.props.instead;
    return (
      <div role="alert" className="p-6 pt-52 text-center space-y-4">
        <p>This page couldn&apos;t be loaded. Your connection may have dropped, or the site was just updated.</p>
        <Button onClick={() => window.location.reload()}>Load it again</Button>
      </div>
    );
  }
}
