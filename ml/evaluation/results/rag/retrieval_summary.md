| configuration            |   hit@1 |   hit@3 |   hit@5 |   MRR@10 |   questions |
|:-------------------------|--------:|--------:|--------:|---------:|------------:|
| A_pivot_minilm           |  0.55   |  0.75   |  0.75   |   0.6621 |          80 |
| B_pivot_minilm_flashrank |  0.85   |  1      |  1      |   0.9    |          80 |
| C_native_multilingual    |  0.0375 |  0.1125 |  0.15   |   0.0869 |          80 |
| D_app_nllb_no_glossary   |  0.4    |  0.5125 |  0.575  |   0.4742 |          80 |
| E_app_nllb_glossary      |  0.575  |  0.6125 |  0.6875 |   0.6141 |          80 |
| F_app_glossary_gemini    |  0.8    |  0.975  |  0.9875 |   0.8754 |          80 |