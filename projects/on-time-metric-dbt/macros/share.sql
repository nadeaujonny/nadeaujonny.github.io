{# Share of rows where a true/false column is true. Rows where it is null are left out of both sides. #}
{% macro share(column) -%}
    round(avg(case when {{ column }} then 1.0 when not {{ column }} then 0.0 end), 4)
{%- endmacro %}
