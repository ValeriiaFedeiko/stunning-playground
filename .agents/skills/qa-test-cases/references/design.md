# Applying design techniques

Read the relevant rows when structured rules or coverage claims need a defensible model.

| Situation | Artifact | Coverage checks |
| --- | --- | --- |
| Input classes | Valid/invalid partitions and representatives | Define domains; isolate invalid fields so another error cannot mask the intended result. |
| Ordered boundaries | Boundaries and selected neighbors | State precision and 2-value or 3-value criterion; deduplicate shared points without losing coverage. |
| Interacting rules | Conditions/actions decision table | Mark infeasible combinations with evidence; justify don't-care conditions; link feasible rules to cases. |
| Stateful workflows | States, events, guards, actions, transitions | Distinguish state, valid-transition, and all-transition coverage; isolate invalid attempts to avoid masking. |
| Configurations | Factors, values, constraints, selected combinations | Pairwise covers pairs, not all combinations. Verify achievable pairs and separately cover critical interactions. |
| Entity lifecycle | Role-by-entity CRUD matrix | Check ownership, persistence, and unchanged state after denied operations. |
| Business journeys | Main, alternate, exception paths | Cover relevant handoffs and recovery; one happy path does not cover alternatives. |
| Difficult exact oracles | Justified input/output transformation relation | Explain why the metamorphic relation must hold, with preconditions and limits. |

Original example: an accepted rule allows integer quantities 2 through 8 inclusive. Partitions are below 2, 2 through 8, and above 8, with representatives 1, 5, 9. For 2-value boundary coverage use 1, 2, 8, 9; for 3-value coverage use 1, 2, 3, 7, 8, 9. Decimal, blank, and text inputs need separate rules. If the basis says only "a small quantity", do not assume these bounds.

For large models, state a reproducible selection method or verify an available generator's constraints. Expose gaps when exhaustive enumeration is impractical. Designed coverage and executed coverage need separate accounting.
