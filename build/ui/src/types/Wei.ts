// Wei amounts from the Smart Node API. The package API forwards integers larger
// than 2^53 as decimal strings so they stay exact; smaller ones stay numbers.
export type Wei = string | number;
