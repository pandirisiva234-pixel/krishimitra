| configuration            |   hit@1 |   hit@3 |   hit@5 |   MRR@10 |   questions |
|:-------------------------|--------:|--------:|--------:|---------:|------------:|
| A_pivot_minilm           |   0.55  |   0.75  |   0.75  |   0.6621 |          40 |
| B_pivot_minilm_flashrank |   0.85  |   1     |   1     |   0.9    |          40 |
| C_native_multilingual    |   0.05  |   0.05  |   0.075 |   0.0709 |          40 |
| D_app_nllb_no_glossary   |   0.425 |   0.575 |   0.575 |   0.5005 |          40 |
| E_app_nllb_glossary      |   0.7   |   0.75  |   0.8   |   0.7321 |          40 |
| F_app_glossary_gemini    |   0.775 |   1     |   1     |   0.8667 |          40 |